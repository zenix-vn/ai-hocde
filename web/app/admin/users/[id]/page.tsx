'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton } from '@/components/admin/ui'
import { Ava, ago } from '@/components/admin/UserBits'

type R = Record<string, string | number | null>
interface Data { user: R; orders: R[]; reviews: R[]; events: R[]; top: R[]; first_seen: number }

const KIND: Record<string, string> = {
  pv: 'Xem', cart: 'Thêm vào giỏ', checkout: 'Vào thanh toán', flash: 'Bấm nạp', flash_ok: 'Nạp xong', flash_err: 'Nạp lỗi',
  download: 'Tải file', build_cart: 'Thêm cả bộ build vào giỏ', build_ai: 'Nhờ AI gợi ý build', search: 'Tìm kiếm',
  chat_open: 'Mở trợ lý AI', chat_question: 'Hỏi trợ lý AI', gift_open: 'Mở hộp quà', gift_win: 'Trúng quà',
  popup_view: 'Thấy popup', community: 'Bấm vào nhóm Facebook', video: 'Xem video', shopee: 'Bấm Mua trên Shopee', popup_click: 'Bấm popup', signup: 'Đăng ký tài khoản', login: 'Đăng nhập',
  nudge_view: 'Thấy lời mời', nudge_click: 'Bấm lời mời', nudge_close: 'Tắt lời mời',
  read: 'Đọc trang', rec_view: 'Thấy gợi ý riêng', rec_click: 'Bấm gợi ý riêng', order: 'Đặt hàng',
}
const TYPE: Record<string, string> = { product: 'Sản phẩm', firmware: 'Firmware', board: 'Mạch', article: 'Bài viết', build: 'Công thức', part: 'Linh kiện' }
const ORDER: Record<string, string> = { new: 'Mới', confirmed: 'Đã xác nhận', shipping: 'Đang giao', done: 'Hoàn tất', cancelled: 'Đã huỷ' }
const DEV: Record<string, string> = { desktop: 'Máy tính', mobile: 'Điện thoại', tablet: 'Máy tính bảng' }

export default function UserDetail() {
  const { id } = useParams<{ id: string }>()
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { call<Data>(`/api/admin/users/${id}`, { admin: true }).then(setD).catch((e) => setErr(e.message)) }, [id])

  if (err) return <Flash kind="warn">{err}</Flash>
  if (!d) return <Skeleton />
  const u = d.user
  const spent = d.orders.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + Number(o.total), 0)
  const addr = [u.address, u.ward, u.province].filter(Boolean).join(', ')
  return (
    <div className="us ud">
      <Link className="adm-back" href="/admin/users"><Icon n="back" />Người dùng</Link>
      <div className="card ud-head">
        <Ava u={u} size={64} />
        <div>
          <h1>{u.name || '(chưa có tên)'}</h1>
          <span className="muted">{u.email}{u.phone ? ` · ${u.phone}` : ''}</span>
          {addr && <span className="muted small">Giao hàng: {u.ship_name ? `${u.ship_name} — ` : ''}{addr}</span>}
        </div>
        <dl className="ud-facts">
          <div><dt>Đăng ký</dt><dd>{new Date(String(u.created_at)).toLocaleString('vi-VN')}</dd></div>
          <div><dt>Lần đầu ghé</dt><dd>{d.first_seen ? new Date(d.first_seen * 1000).toLocaleDateString('vi-VN') : '—'}</dd></div>
          <div><dt>Hoạt động</dt><dd>{ago(u.last_seen || u.last_login)}</dd></div>
          <div><dt>Đăng nhập</dt><dd>{Number(u.login_count) || 1} lần</dd></div>
          <div><dt>Nguồn</dt><dd>{u.first_ref || 'trực tiếp'}</dd></div>
          <div><dt>Thiết bị</dt><dd>{DEV[String(u.device)] ?? '—'}</dd></div>
          <div><dt>Chi tiêu</dt><dd>{spent ? formatVnd(spent) : '—'}</dd></div>
        </dl>
      </div>

      <div className="ud-grid">
        <section className="card ud-card">
          <h2>Hành trình gần đây <small className="muted">(gồm cả lúc chưa đăng nhập)</small></h2>
          {d.events.length === 0 ? <p className="muted">Chưa có hoạt động nào được ghi.</p> : (
            <ol className="ud-tl">
              {d.events.map((e, i) => {
                const name = e.target_name || (e.kind === 'pv' ? String(e.path).split('?')[0] : '')
                return (
                  <li key={i} className={`k-${e.kind}`}>
                    <span className="ud-dot" />
                    <span className="ud-what">
                      <b>{KIND[String(e.kind)] ?? e.kind}</b>
                      {e.t ? <span className="muted"> {TYPE[String(e.t)]?.toLowerCase()}</span> : null}
                      {name && <> {e.path ? <a href={String(e.path)} target="_blank" rel="noreferrer">{name}</a> : name}</>}
                      {e.label && e.kind !== 'pv' ? <span className="ud-label">“{e.label}”{e.kind === 'search' ? ` · ${e.n} kết quả` : ''}</span> : null}
                      {e.ref ? <span className="ud-label">từ {e.ref}</span> : null}
                    </span>
                    <time className="muted small" title={new Date(Number(e.ts) * 1000).toLocaleString('vi-VN')}>{new Date(Number(e.ts) * 1000).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</time>
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        <div className="ud-side">
          <section className="card ud-card">
            <h2>Quan tâm nhiều nhất</h2>
            {d.top.length === 0 ? <p className="muted">—</p> : (
              <ul className="ud-top">{d.top.map((t, i) => <li key={i}><span className="muted small">{TYPE[String(t.t)]}</span><b>{t.target_name || `#${t.tid}`}</b><span>{t.n} lượt</span></li>)}</ul>
            )}
          </section>
          <section className="card ud-card">
            <h2>Đơn hàng ({d.orders.length})</h2>
            {d.orders.length === 0 ? <p className="muted">Chưa có đơn.</p> : (
              <ul className="ud-orders">
                {d.orders.map((o) => (
                  <li key={String(o.id)}>
                    <Link href={`/admin/orders/${o.id}`}><b className="mono">{o.code}</b></Link>
                    <span className={`ud-st st-${o.status}`}>{ORDER[String(o.status)] ?? o.status}</span>
                    <span>{formatVnd(Number(o.total))}</span>
                    <small className="muted">{new Date(String(o.created_at)).toLocaleDateString('vi-VN')} · {o.items}</small>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="card ud-card">
            <h2>Đánh giá & bình luận ({d.reviews.length})</h2>
            {d.reviews.length === 0 ? <p className="muted">Chưa viết gì.</p> : (
              <ul className="ud-rv">
                {d.reviews.map((r) => (
                  <li key={String(r.id)}>
                    <span className="muted small">{r.target_link ? <a href={`${r.target_link}#review-${r.parent_id ?? r.id}`} target="_blank" rel="noreferrer">{r.target_name}</a> : '(đã xoá)'}
                      {Number(r.rating) > 0 && <span className="in-star"> {'★'.repeat(Number(r.rating))}</span>}{r.status !== 'approved' && ` · ${r.status === 'pending' ? 'chờ duyệt' : 'đã ẩn'}`}</span>
                    <p>{r.body || '(chỉ chấm sao)'}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
