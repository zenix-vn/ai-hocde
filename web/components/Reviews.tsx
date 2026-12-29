'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { call } from '@/lib/client-api'
import { cleanPath } from '@/lib/ctv-link'
import { Icon } from '@/components/Icon'

/*
 * Đánh giá (sản phẩm, firmware — có sao, mỗi người một bài) và bình luận (bài viết, công thức build) của người dùng.
 * Viết cần đăng nhập Google; đọc thì ai cũng xem được. Nội dung là chữ thuần (hiển thị dạng text, không HTML).
 */

export type ReviewType = 'product' | 'firmware' | 'article' | 'build'

interface Rv {
  id: number; name: string; picture: string; rating: number; body: string; created_at: string; updated_at: string
  is_admin: boolean; verified: boolean; likes: number; liked: boolean; mine: boolean; pending: boolean; replies?: Rv[]
}
interface Summary { count: number; avg: number; dist: number[]; comments: number }
interface Data {
  summary: Summary; items: Rv[]; total: number; has_more: boolean; rated: boolean; moderated: boolean
  me: { name: string; picture: string } | null; mine: { id: number; rating: number; body: string; status: string } | null
}

const W = { 'X-Requested-With': 'aihd' }
const LABEL = ['', 'Rất tệ', 'Chưa tốt', 'Bình thường', 'Tốt', 'Tuyệt vời']

function Stars({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="rv-stars" role="img" aria-label={`${n} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, n - i + 1))
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
            <defs><linearGradient id={`rvg${i}-${Math.round(fill * 10)}`}><stop offset={`${fill * 100}%`} stopColor="currentColor" /><stop offset={`${fill * 100}%`} stopColor="transparent" /></linearGradient></defs>
            <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill={`url(#rvg${i}-${Math.round(fill * 10)})`} stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
        )
      })}
    </span>
  )
}

function StarPick({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [hover, setHover] = useState(0)
  const v = hover || value
  return (
    <div className="rv-pick" role="radiogroup" aria-label="Chọn số sao" onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((i) => (
        <button key={i} type="button" role="radio" aria-checked={value === i} aria-label={`${i} sao — ${LABEL[i]}`}
          className={i <= v ? 'on' : ''} onMouseEnter={() => setHover(i)} onClick={() => onChange(i)}>
          <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" /></svg>
        </button>
      ))}
      <span className="rv-pick-label">{v ? LABEL[v] : 'Chạm để chấm điểm'}</span>
    </div>
  )
}

function Avatar({ r }: { r: { name: string; picture: string; is_admin?: boolean } }) {
  if (r.is_admin) return <span className="rv-ava shop"><Icon name="cart" size={16} /></span>
  // eslint-disable-next-line @next/next/no-img-element
  if (r.picture) return <img className="rv-ava" src={r.picture} alt="" width={36} height={36} referrerPolicy="no-referrer" loading="lazy" />
  return <span className="rv-ava">{(r.name.trim().split(/\s+/).pop() ?? '?').charAt(0).toUpperCase()}</span>
}

function when(s: string) {
  const d = new Date(s)
  const sec = (Date.now() - d.getTime()) / 1000
  if (sec < 60) return 'vừa xong'
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`
  if (sec < 86400 * 7) return `${Math.floor(sec / 86400)} ngày trước`
  return d.toLocaleDateString('vi-VN')
}

export default function Reviews({ type, id, title }: { type: ReviewType; id: number; title?: string }) {
  const path = cleanPath(usePathname() || '')
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [star, setStar] = useState(0)
  const [sort, setSort] = useState<'new' | 'top'>('new')
  const [more, setMore] = useState(false)
  const [write, setWrite] = useState(false)
  const [rating, setRating] = useState(0)
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [replyTo, setReplyTo] = useState(0)
  const [edit, setEdit] = useState(0)
  const boxRef = useRef<HTMLTextAreaElement>(null)

  const load = useCallback(async (append = false, offset = 0) => {
    const q = new URLSearchParams({ type, id: String(id), sort, offset: String(offset) })
    if (star) q.set('star', String(star))
    try {
      const r = await call<Data>(`/api/reviews?${q}`)
      setD((old) => (append && old ? { ...r, items: [...old.items, ...r.items] } : r))
      setErr('')
    } catch (e) { setErr((e as Error).message) }
  }, [type, id, sort, star])
  useEffect(() => { load() }, [load])

  // mở từ thông báo (#review-123): cuộn tới bài đó sau khi tải
  useEffect(() => {
    if (!d || typeof location === 'undefined' || !location.hash.startsWith('#review-')) return
    const el = document.getElementById(location.hash.slice(1))
    if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('rv-flash') }
  }, [d])

  if (err && !d) return null // lỗi tải: không chiếm chỗ trang
  if (!d) return <section className="rv" id="danh-gia" aria-busy="true"><div className="rv-skel" /></section>

  const rated = d.rated
  const s = d.summary
  const login = `/api/account/login?next=${encodeURIComponent(path + '#danh-gia')}`
  const heading = title ?? (rated ? 'Đánh giá' : 'Bình luận')

  function openWrite() {
    if (d?.mine) { setRating(d.mine.rating); setBody(d.mine.body) }
    setWrite(true); setMsg(null)
    setTimeout(() => boxRef.current?.focus(), 30)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setMsg(null)
    if (rated && !rating) { setMsg({ ok: false, text: 'Hãy chọn số sao.' }); return }
    if (!rated && body.trim().length < 2) { setMsg({ ok: false, text: 'Hãy nhập nội dung bình luận.' }); return }
    setBusy(true)
    try {
      const r = await call<{ pending: boolean; updated?: boolean }>('/api/reviews', { method: 'POST', headers: W, json: { type, id, rating, body } })
      setMsg({ ok: true, text: r.pending ? 'Đã gửi — bài sẽ hiển thị sau khi cửa hàng duyệt.' : r.updated ? 'Đã cập nhật đánh giá của bạn.' : rated ? 'Cảm ơn bạn đã đánh giá!' : 'Đã đăng bình luận.' })
      setWrite(false); setBody(''); setRating(0)
      await load()
    } catch (er) { setMsg({ ok: false, text: (er as Error).message }) }
    setBusy(false)
  }

  async function like(r: Rv) {
    if (!d?.me) { location.href = login; return }
    try {
      const x = await call<{ liked: boolean; likes: number }>(`/api/reviews/${r.id}/like`, { method: 'POST', headers: W })
      const upd = (l: Rv[]): Rv[] => l.map((i) => (i.id === r.id ? { ...i, ...x } : { ...i, replies: i.replies && upd(i.replies) }))
      setD({ ...d, items: upd(d.items) })
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
  }

  async function remove(r: Rv) {
    if (!confirm(r.replies ? 'Xoá bài này (kèm các trả lời)?' : 'Xoá trả lời này?')) return
    try { await call(`/api/reviews/${r.id}`, { method: 'DELETE', headers: W }); await load() } catch (e) { setMsg({ ok: false, text: (e as Error).message }) }
  }

  const loadMore = async () => { setMore(true); await load(true, d.items.length); setMore(false) }

  return (
    <section className="rv" id="danh-gia" aria-labelledby="rv-h">
      <div className="rv-head">
        <h2 id="rv-h">{heading} {(rated ? s.count : s.comments) > 0 && <span className="rv-n">{rated ? s.count : s.comments}</span>}</h2>
      </div>

      {rated && (
        <div className="rv-sum card">
          <div className="rv-score">
            <b>{s.count ? s.avg.toFixed(1) : '–'}</b>
            <Stars n={s.avg} size={20} />
            <span className="muted small">{s.count ? `${s.count} đánh giá` : 'Chưa có đánh giá'}</span>
          </div>
          <div className="rv-dist">
            {[5, 4, 3, 2, 1].map((i) => {
              const c = s.dist[i - 1] ?? 0
              return (
                <button key={i} type="button" className={`rv-bar${star === i ? ' on' : ''}`} disabled={!c && star !== i}
                  onClick={() => setStar(star === i ? 0 : i)} aria-pressed={star === i} aria-label={`Lọc ${i} sao (${c})`}>
                  <span>{i} ★</span>
                  <span className="rv-track"><span style={{ width: `${s.count ? (c / s.count) * 100 : 0}%` }} /></span>
                  <span className="rv-c">{c}</span>
                </button>
              )
            })}
          </div>
          <div className="rv-cta">
            <p>{d.mine ? 'Bạn đã đánh giá mục này.' : type === 'firmware' ? 'Đã dùng firmware này? Chia sẻ trải nghiệm để người sau chọn dễ hơn.' : 'Đã dùng sản phẩm? Chia sẻ cảm nhận của bạn.'}</p>
            {d.me
              ? !write && <button type="button" className="btn btn-primary" onClick={openWrite}><Icon name="chat" />{d.mine ? 'Sửa đánh giá của bạn' : 'Viết đánh giá'}</button>
              : <a className="btn btn-primary" href={login}><Icon name="user" />Đăng nhập Google để đánh giá</a>}
          </div>
        </div>
      )}

      {/* ô viết: đánh giá (mở bằng nút) hoặc bình luận (luôn hiện) */}
      {(write || !rated) && (d.me ? (
        <form className="rv-form card" onSubmit={submit}>
          <div className="rv-form-who"><Avatar r={d.me} /><b>{d.me.name}</b></div>
          {rated && <StarPick value={rating} onChange={setRating} />}
          <textarea ref={boxRef} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} rows={rated ? 4 : 3}
            placeholder={rated ? 'Chất lượng, đóng gói, cài đặt có dễ không… (không bắt buộc)' : 'Viết bình luận, câu hỏi hoặc kinh nghiệm của bạn…'} aria-label="Nội dung" />
          <div className="rv-form-foot">
            <span className="muted small">{body.length}/2000{d.moderated && ' · Bài sẽ hiển thị sau khi duyệt'}</span>
            <span className="rv-form-btns">
              {rated && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setWrite(false); setMsg(null) }}>Huỷ</button>}
              <button className="btn btn-primary btn-sm" disabled={busy}><Icon name="send" />{busy ? 'Đang gửi…' : rated ? (d.mine ? 'Cập nhật' : 'Gửi đánh giá') : 'Đăng bình luận'}</button>
            </span>
          </div>
        </form>
      ) : (
        <div className="rv-login card">
          <Icon name="chat" size={22} />
          <span>Đăng nhập bằng tài khoản Google để bình luận, đặt câu hỏi.</span>
          <a className="btn btn-primary btn-sm" href={login}>Đăng nhập Google</a>
        </div>
      ))}
      {msg && <div className={`callout ${msg.ok ? 'ok' : 'warn'} rv-msg`} role="status">{msg.text}</div>}

      {(d.items.length > 0 || star > 0) && (
        <div className="rv-tools">
          {star > 0 && <button type="button" className="chip on" onClick={() => setStar(0)}>{star} sao <Icon name="close" size={12} /></button>}
          <span className="rv-sort">
            <button type="button" className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>Mới nhất</button>
            <button type="button" className={sort === 'top' ? 'on' : ''} onClick={() => setSort('top')}>Hữu ích nhất</button>
          </span>
        </div>
      )}

      <ul className="rv-list">
        {d.items.map((r) => (
          <Item key={r.id} r={r} rated={rated} me={!!d.me} login={login} onLike={like} onRemove={remove}
            editing={edit === r.id} onEdit={() => (r.mine && rated ? openWrite() : setEdit(r.id))} onEdited={() => { setEdit(0); load() }} onCancelEdit={() => setEdit(0)}
            replying={replyTo === r.id} onReply={() => (d.me ? setReplyTo(replyTo === r.id ? 0 : r.id) : (location.href = login))}
            onReplied={async (pending) => { setReplyTo(0); setMsg(pending ? { ok: true, text: 'Đã gửi trả lời — sẽ hiển thị sau khi duyệt.' } : null); await load() }}
            type={type} target={id} />
        ))}
      </ul>
      {!d.items.length && (
        <p className="muted rv-empty">{star ? `Chưa có đánh giá ${star} sao.` : rated ? 'Hãy là người đầu tiên đánh giá.' : 'Chưa có bình luận nào — hãy mở đầu cuộc trò chuyện.'}</p>
      )}
      {d.has_more && <button type="button" className="btn btn-ghost rv-more" onClick={loadMore} disabled={more}>{more ? 'Đang tải…' : `Xem thêm (${d.total - d.items.length})`}</button>}
    </section>
  )
}

function Item({ r, rated, me, login, onLike, onRemove, onEdit, editing, onEdited, onCancelEdit, replying, onReply, onReplied, type, target, child }: {
  r: Rv; rated: boolean; me: boolean; login: string; onLike: (r: Rv) => void; onRemove: (r: Rv) => void
  onEdit: () => void; editing: boolean; onEdited: () => void; onCancelEdit: () => void
  replying?: boolean; onReply?: () => void; onReplied?: (pending: boolean) => void; type: ReviewType; target: number; child?: boolean
}) {
  const [text, setText] = useState('')
  const [eText, setEText] = useState(r.body)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [editChild, setEditChild] = useState(0)

  async function reply(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    if (text.trim().length < 2) return
    setBusy(true)
    try {
      const x = await call<{ pending: boolean }>('/api/reviews', { method: 'POST', headers: W, json: { type, id: target, parent_id: r.id, body: text } })
      setText(''); onReplied?.(x.pending)
    } catch (er) { setErr((er as Error).message) }
    setBusy(false)
  }
  async function saveEdit(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    setBusy(true)
    try { await call(`/api/reviews/${r.id}`, { method: 'PUT', headers: W, json: { body: eText, rating: r.rating } }); onEdited() }
    catch (er) { setErr((er as Error).message) }
    setBusy(false)
  }

  return (
    <li className={`rv-item${child ? ' child' : ''}${r.is_admin ? ' shop' : ''}`} id={`review-${r.id}`}>
      <Avatar r={r} />
      <div className="rv-main">
        <div className="rv-meta">
          <b>{r.name}</b>
          {r.is_admin && <span className="rv-badge shop">Cửa hàng</span>}
          {r.verified && <span className="rv-badge ok"><Icon name="check-circle" size={12} />{type === 'firmware' ? 'Đã sở hữu' : 'Đã mua hàng'}</span>}
          {r.pending && <span className="rv-badge wait">Đang chờ duyệt</span>}
          <span className="muted small" title={new Date(r.created_at).toLocaleString('vi-VN')}>{when(r.created_at)}{r.updated_at && ' · đã sửa'}</span>
        </div>
        {rated && !child && r.rating > 0 && <Stars n={r.rating} size={15} />}
        {editing ? (
          <form className="rv-reply" onSubmit={saveEdit}>
            <textarea value={eText} onChange={(e) => setEText(e.target.value)} maxLength={2000} rows={3} aria-label="Sửa nội dung" autoFocus />
            <span className="rv-form-btns">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onCancelEdit}>Huỷ</button>
              <button className="btn btn-primary btn-sm" disabled={busy}>Lưu</button>
            </span>
          </form>
        ) : r.body && <p className="rv-body">{r.body}</p>}
        <div className="rv-acts">
          {!r.mine && !r.is_admin && (
            <button type="button" className={r.liked ? 'on' : ''} onClick={() => onLike(r)} aria-pressed={r.liked}>
              <Icon name="check" size={14} />Hữu ích{r.likes > 0 && ` (${r.likes})`}
            </button>
          )}
          {r.mine && r.likes > 0 && <span className="muted small">{r.likes} người thấy hữu ích</span>}
          {!child && onReply && <button type="button" onClick={onReply}><Icon name="chat" size={14} />Trả lời</button>}
          {r.mine && !editing && <button type="button" onClick={onEdit}>Sửa</button>}
          {r.mine && <button type="button" onClick={() => onRemove(r)}><Icon name="trash" size={14} />Xoá</button>}
        </div>
        {err && <p className="rv-err" role="alert">{err}</p>}
        {r.replies && r.replies.length > 0 && (
          <ul className="rv-list rv-replies">
            {r.replies.map((x) => (
              <Item key={x.id} r={x} rated={rated} me={me} login={login} onLike={onLike} onRemove={onRemove} type={type} target={target} child
                editing={editChild === x.id} onEdit={() => setEditChild(x.id)} onEdited={() => { setEditChild(0); onEdited() }} onCancelEdit={() => setEditChild(0)} />
            ))}
          </ul>
        )}
        {replying && (
          <form className="rv-reply" onSubmit={reply}>
            <textarea value={text} onChange={(e) => setText(e.target.value)} maxLength={2000} rows={2} placeholder={`Trả lời ${r.name}…`} aria-label="Nội dung trả lời" autoFocus />
            <span className="rv-form-btns">
              <button type="button" className="btn btn-ghost btn-sm" onClick={onReply}>Huỷ</button>
              <button className="btn btn-primary btn-sm" disabled={busy || text.trim().length < 2}><Icon name="send" />Gửi</button>
            </span>
          </form>
        )}
      </div>
    </li>
  )
}
