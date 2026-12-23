'use client'

import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

/* Quản lý đánh giá & bình luận của người dùng: duyệt / ẩn / xoá, trả lời với tư cách cửa hàng, bật chế độ duyệt trước. */

interface Rv {
  id: number; user_id: number | null; parent_id: number | null; rating: number; body: string; status: 'approved' | 'pending' | 'hidden'
  is_admin: number; verified: number; likes: number; created_at: string; updated_at: string; uname: string; upic: string; uemail: string
  target_type: string; target_id: number; target_name: string; target_link: string; type_label: string
  parent_body: string; parent_name: string; shop_replies: number
}
interface Data { items: Rv[]; total: number; counts: Record<string, number>; moderate: boolean }

const STATUS: Record<string, string> = { approved: 'Đang hiện', pending: 'Chờ duyệt', hidden: 'Đã ẩn' }
const TYPES: [string, string][] = [['', 'Tất cả loại'], ['product', 'Sản phẩm'], ['firmware', 'Firmware'], ['article', 'Bài viết'], ['build', 'Công thức build']]

export default function AdminReviews() {
  const { toast, confirm } = useUi()
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [status, setStatus] = useState('all')
  const [type, setType] = useState('')
  const [q, setQ] = useState('')
  const [qq, setQq] = useState('')
  const [reply, setReply] = useState(0)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(0)

  const load = useCallback(async (offset = 0) => {
    const p = new URLSearchParams({ status, type, q: qq, offset: String(offset) })
    try {
      const r = await call<Data>(`/api/admin/reviews?${p}`, { admin: true })
      setD((old) => (offset && old ? { ...r, items: [...old.items, ...r.items] } : r)); setErr('')
    } catch (e) { setErr((e as Error).message) }
  }, [status, type, qq])
  useEffect(() => { load() }, [load])
  useEffect(() => { const t = setTimeout(() => setQq(q.trim()), 350); return () => clearTimeout(t) }, [q])

  async function setSt(r: Rv, st: string) {
    setBusy(r.id)
    try { await call(`/api/admin/reviews/${r.id}`, { method: 'PUT', json: { status: st }, admin: true }); await load(); toast('ok', st === 'approved' ? 'Đã hiện bài.' : st === 'hidden' ? 'Đã ẩn bài.' : 'Đã chuyển về chờ duyệt.') }
    catch (e) { toast('warn', (e as Error).message) }
    setBusy(0)
  }
  async function del(r: Rv) {
    if (!(await confirm({ title: 'Xoá bài này?', text: r.parent_id ? 'Xoá vĩnh viễn trả lời này.' : 'Xoá vĩnh viễn bài và mọi trả lời bên dưới.', ok: 'Xoá', danger: true }))) return
    setBusy(r.id)
    try { await call(`/api/admin/reviews/${r.id}`, { method: 'DELETE', admin: true }); await load(); toast('ok', 'Đã xoá.') }
    catch (e) { toast('warn', (e as Error).message) }
    setBusy(0)
  }
  async function sendReply(r: Rv) {
    if (text.trim().length < 2) return
    setBusy(r.id)
    try {
      await call(`/api/admin/reviews/${r.id}/reply`, { method: 'POST', json: { body: text }, admin: true })
      setReply(0); setText(''); await load()
      toast('ok', r.user_id ? 'Đã trả lời — người viết sẽ nhận thông báo.' : 'Đã trả lời.')
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy(0)
  }
  async function toggleModerate(v: boolean) {
    try { await call('/api/admin/reviews/conf', { method: 'PUT', json: { moderate: v }, admin: true }); await load(); toast('ok', v ? 'Bài mới sẽ chờ duyệt trước khi hiện.' : 'Bài mới hiện ngay sau khi gửi.') }
    catch (e) { toast('warn', (e as Error).message) }
  }

  if (err && !d) return <Flash kind="warn">{err}</Flash>
  const c = d?.counts ?? {}
  const all = Object.values(c).reduce((a, b) => a + b, 0)

  return (
    <div className="rvm">
      <div className="adm-head">
        <h1>Đánh giá & bình luận</h1>
        <span className="sub">Đánh giá sản phẩm, firmware và bình luận ở bài kiến thức, công thức build — người dùng viết khi đăng nhập Google</span>
      </div>

      <div className="card rvm-mod">
        <label className="rvm-switch">
          <input type="checkbox" checked={!!d?.moderate} onChange={(e) => toggleModerate(e.target.checked)} disabled={!d} />
          <span><b>Duyệt trước khi hiện</b><small>{d?.moderate ? 'Bài mới chờ bạn duyệt — chỉ người viết thấy bài của họ.' : 'Đang tắt: bài mới hiện ngay. Bạn vẫn ẩn/xoá được bất kỳ lúc nào.'}</small></span>
        </label>
      </div>

      <div className="rvm-bar">
        <div className="rvm-tabs" role="tablist">
          {[['all', 'Tất cả', all], ['pending', 'Chờ duyệt', c.pending ?? 0], ['approved', 'Đang hiện', c.approved ?? 0], ['hidden', 'Đã ẩn', c.hidden ?? 0]].map(([k, l, n]) => (
            <button key={k} role="tab" aria-selected={status === k} onClick={() => setStatus(String(k))} className={k === 'pending' && Number(n) > 0 ? 'hot' : ''}>
              {l} <span>{n}</span>
            </button>
          ))}
        </div>
        <select value={type} onChange={(e) => setType(e.target.value)} aria-label="Lọc theo loại">
          {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm nội dung, tên, email…" aria-label="Tìm kiếm" />
      </div>

      {!d ? <Skeleton /> : d.items.length === 0 ? (
        <div className="card rvm-empty"><Icon n="chat" /><p>{status === 'pending' ? 'Không có bài nào chờ duyệt.' : 'Chưa có đánh giá / bình luận nào.'}</p></div>
      ) : (
        <ul className="rvm-list">
          {d.items.map((r) => (
            <li key={r.id} className={`card rvm-item st-${r.status}`}>
              <div className="rvm-top">
                {r.is_admin
                  ? <span className="rvm-ava shop"><Icon n="cart" /></span>
                  // eslint-disable-next-line @next/next/no-img-element
                  : r.upic ? <img className="rvm-ava" src={r.upic} alt="" referrerPolicy="no-referrer" /> : <span className="rvm-ava">{(r.uname || '?').trim().split(/\s+/).pop()?.charAt(0).toUpperCase()}</span>}
                <div className="rvm-who">
                  <b>{r.is_admin ? 'Cửa hàng' : r.uname || 'Người dùng'}</b>
                  {!r.is_admin && r.uemail && <span className="muted small">{r.uemail}</span>}
                </div>
                <span className={`rvm-st ${r.status}`}>{STATUS[r.status]}</span>
              </div>
              <div className="rvm-target">
                <span className="rvm-type">{r.type_label}</span>
                {r.target_link
                  ? <a href={`${r.target_link}#review-${r.parent_id ?? r.id}`} target="_blank" rel="noreferrer">{r.target_name}<Icon n="ext" /></a>
                  : <span className="muted">(nội dung đã xoá)</span>}
                <span className="muted small">· {new Date(r.created_at).toLocaleString('vi-VN')}{r.updated_at && ' · đã sửa'}</span>
              </div>
              {r.parent_id && <div className="rvm-parent"><Icon n="undo" /> Trả lời {r.parent_name || 'cửa hàng'}: “{r.parent_body.slice(0, 140)}{r.parent_body.length > 140 ? '…' : ''}”</div>}
              {r.rating > 0 && <div className="rvm-stars" aria-label={`${r.rating} sao`}>{'★'.repeat(r.rating)}<span>{'★'.repeat(5 - r.rating)}</span>{r.verified ? <em>Đã mua</em> : null}</div>}
              {r.body ? <p className="rvm-body">{r.body}</p> : <p className="muted small">(chỉ chấm sao, không nhận xét)</p>}
              <div className="rvm-acts">
                {r.status !== 'approved' && <button type="button" className="btn btn-primary btn-sm" disabled={busy === r.id} onClick={() => setSt(r, 'approved')}><Icon n="save" />{r.status === 'pending' ? 'Duyệt' : 'Hiện lại'}</button>}
                {r.status !== 'hidden' && <button type="button" className="btn btn-ghost btn-sm" disabled={busy === r.id} onClick={() => setSt(r, 'hidden')}>Ẩn</button>}
                {!r.is_admin && <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setReply(reply === r.id ? 0 : r.id); setText('') }}><Icon n="chat" />Trả lời{r.shop_replies > 0 && ` (${r.shop_replies})`}</button>}
                <button type="button" className="btn btn-ghost btn-sm rvm-del" disabled={busy === r.id} onClick={() => del(r)} aria-label="Xoá"><Icon n="trash" /></button>
                {r.likes > 0 && <span className="muted small">{r.likes} hữu ích</span>}
              </div>
              {reply === r.id && (
                <div className="rvm-reply">
                  <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={2000} autoFocus placeholder={`Trả lời ${r.uname || 'khách'} với tư cách cửa hàng…`} />
                  <div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReply(0)}>Huỷ</button>
                    <button type="button" className="btn btn-primary btn-sm" disabled={busy === r.id || text.trim().length < 2} onClick={() => sendReply(r)}>Gửi trả lời</button>
                  </div>
                  {r.status === 'pending' && <small className="muted">Trả lời sẽ duyệt luôn bài này.</small>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {d && d.items.length < d.total && <button type="button" className="btn btn-ghost" onClick={() => load(d.items.length)}>Xem thêm ({d.total - d.items.length})</button>}
    </div>
  )
}
