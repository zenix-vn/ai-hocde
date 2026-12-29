'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import { SpxPanel } from '@/components/admin/Spx'
import { CtvPanel } from '@/components/admin/CtvPanel'

type O = Record<string, string | number>
interface Item { id: number; name: string; sku: string; price: number; qty: number; firmware_id: number | null }

export default function OrderDetail() {
  const { id } = useParams<{ id: string }>()
  const [o, setO] = useState<O | null>(null)
  const [items, setItems] = useState<Item[]>([])
  const [note, setNote] = useState('')
  const [trackUrl, setTrackUrl] = useState('')
  const [msg, setMsg] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null)
  const { toast, confirm } = useUi()

  const load = useCallback(() => {
    call<{ order: O; items: Item[]; tracking_url: string }>(`/api/admin/orders/${id}`, { admin: true })
      .then((d) => { setO(d.order); setItems(d.items); setNote(String(d.order.admin_note ?? '')); setTrackUrl(d.tracking_url ?? '') })
      .catch((e) => setMsg({ kind: 'warn', text: e.message }))
  }, [id])
  useEffect(load, [load])

  async function patch(body: Record<string, string | number>, ok: string) {
    try {
      setO(await call<O>(`/api/admin/orders/${id}`, { method: 'PATCH', json: body, admin: true }))
      toast('ok', ok)
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
  }
  if (!o) return msg ? <Flash kind="warn">{msg.text}</Flash> : <Skeleton />
  const cancelled = o.status === 'cancelled'
  const digital = items.some((i) => i.firmware_id)
  const physical = items.some((i) => !i.firmware_id)
  const paid = o.payment_status === 'paid'
  return (
    <>
      <Link className="adm-back" href="/admin/orders"><Icon n="back" />Danh sách đơn</Link>
      <div className="adm-head" style={{ marginTop: 8 }}>
        <h1>Đơn {o.code}</h1>
        <span className={`badge ${o.status}`}>{STATUS_LABEL[String(o.status)]}</span>
        <span className="sub">Đặt lúc {new Date(String(o.created_at)).toLocaleString('vi-VN')}</span>
      </div>
      {msg && <Flash kind={msg.kind}>{msg.text}</Flash>}
      {digital && !cancelled && !paid && (
        <Flash kind="warn">
          Đơn có <b>firmware</b>: khách chưa được tải. {o.paid_claimed_at ? <>Khách đã bấm <b>“Tôi đã chuyển khoản”</b> lúc {new Date(String(o.paid_claimed_at)).toLocaleString('vi-VN')}. </> : null}
          Kiểm tra tài khoản ngân hàng (nội dung <code>AIHD {o.code}</code>, số tiền {formatVnd(Number(o.total))}) rồi bấm <b>Xác nhận đã nhận tiền &amp; kích hoạt tải</b>.
        </Flash>
      )}
      {!cancelled && o.deposit_status === 'claimed' && (
        <Flash kind="warn">
          Khách báo <b>đã chuyển cọc {formatVnd(Number(o.deposit))}</b>{o.deposit_claimed_at ? <> lúc {new Date(String(o.deposit_claimed_at)).toLocaleString('vi-VN')}</> : null}.
          Kiểm tra tài khoản ngân hàng (nội dung <code>COC {o.code}</code>) rồi bấm <b>Duyệt đã nhận cọc</b> ở khung bên phải — khách sẽ nhận thông báo.
        </Flash>
      )}
      {digital && !cancelled && paid && <Flash kind="ok">✓ Link tải về đã được kích hoạt. Khách tải ở trang đơn hàng (mã đơn + số điện thoại).</Flash>}
      <div className="cart-grid">
        <div className="card">
          <h3>Sản phẩm</h3>
          <div className="tbl-wrap" style={{ margin: '10px 0 0' }}><table><thead>
            <tr><th>Tên</th><th>SKU</th><th>Giá</th><th>SL</th><th style={{ textAlign: 'right' }}>Thành tiền</th></tr></thead><tbody>
            {items.map((i) => (
              <tr key={i.id}><td>{i.name}{i.firmware_id ? <> <span className="badge">Firmware</span></> : null}</td><td>{i.sku}</td><td>{formatVnd(i.price)}</td><td>{i.qty}</td><td style={{ textAlign: 'right' }}>{formatVnd(i.price * i.qty)}</td></tr>
            ))}
            <tr><td colSpan={4}>Vận chuyển</td><td style={{ textAlign: 'right' }}>{formatVnd(Number(o.shipping_fee))}</td></tr>
            {Number(o.discount) > 0 && <tr><td colSpan={4}>Giảm giá — mã <b>{o.coupon_code}</b></td><td style={{ textAlign: 'right' }}>−{formatVnd(Number(o.discount))}</td></tr>}
            {!!o.gift_name && <tr className="gift-row"><td colSpan={4}>Quà tặng ngẫu nhiên: <b>{o.gift_name}</b>{Number(o.gift_discount) > 0 ? '' : ' (quà hiện vật — nhớ gửi kèm)'}</td><td style={{ textAlign: 'right' }}>{Number(o.gift_discount) > 0 ? `−${formatVnd(Number(o.gift_discount))}` : '0 đ'}</td></tr>}
            <tr><td colSpan={4}><b>Tổng</b></td><td style={{ textAlign: 'right' }}><b>{formatVnd(Number(o.total))}</b></td></tr>
          </tbody></table></div>
          <h3 style={{ marginTop: 20 }}>Khách hàng</h3>
          <p>
            {o.customer_name} · <a href={`tel:${o.phone}`}>{o.phone}</a>{o.email ? ` · ${o.email}` : ''}<br />
            {o.address ? <>{[o.address, o.ward, o.province].filter(Boolean).join(', ')}</> : <span className="muted">Không có địa chỉ (đơn sản phẩm số)</span>}
          </p>
          {o.note && <p className="muted">Ghi chú của khách: {o.note}</p>}
        </div>
        <aside className="card sum-box adm-form">
          <h3>Xử lý</h3>
          {!cancelled && (
            <div className="chips">
              {(['new', 'confirmed', 'shipping', 'done'] as const).filter((s) => s !== o.status).map((s) => (
                <button key={s} className="btn btn-ghost btn-sm" onClick={() => patch({ status: s }, `Đã chuyển sang “${STATUS_LABEL[s]}”.`)}>→ {STATUS_LABEL[s]}</button>
              ))}
              <button className="btn btn-danger btn-sm"
                onClick={async () => (await confirm({ title: 'Huỷ đơn này?', text: 'Hàng sẽ được hoàn lại kho và không thể mở lại.', ok: 'Huỷ đơn', danger: true })) && patch({ status: 'cancelled' }, 'Đã huỷ đơn và hoàn kho.')}>
                Huỷ đơn
              </button>
            </div>
          )}
          <div>Thanh toán: {o.payment_method === 'bank' ? 'Chuyển khoản' : o.payment_method === 'free' ? 'Miễn phí (0đ)' : 'COD'} — <span className={`badge ${o.payment_status}`}>{o.payment_status === 'paid' ? 'đã thu' : 'chưa thu'}</span></div>
          {!cancelled && o.payment_method !== 'free' && (paid
            ? <button className="btn btn-ghost btn-sm" onClick={() => patch({ payment_status: 'unpaid' }, digital ? 'Đã thu hồi: khách không tải được nữa.' : 'Đã cập nhật thanh toán.')}>{digital ? 'Thu hồi (đánh dấu chưa thu)' : 'Đánh dấu chưa thu'}</button>
            : <button className={`btn btn-sm ${digital ? 'btn-primary' : 'btn-ghost'}`} onClick={() => patch({ payment_status: 'paid' }, digital ? 'Đã kích hoạt link tải cho khách.' : 'Đã cập nhật thanh toán.')}>
              {digital ? '✓ Xác nhận đã nhận tiền & kích hoạt tải' : 'Đánh dấu đã thu tiền'}
            </button>)}
          {physical && !cancelled && o.payment_method === 'cod' && <DepositPanel o={o} patch={patch} />}
          {physical && !cancelled && (
            <SpxPanel key={`${o.spx_tracking}|${o.updated_at}`} id={id} trackUrl={trackUrl} onChange={load}
              o={{ code: o.code, status: String(o.status), spx_exported_at: String(o.spx_exported_at ?? ''), spx_created_at: String(o.spx_created_at ?? ''), spx_tracking: String(o.spx_tracking ?? ''), spx_status: String(o.spx_status ?? ''), spx_status_at: String(o.spx_status_at ?? '') }} />
          )}
          <CtvPanel key={`ctv-${o.updated_at}`} id={id} />
          <label>Ghi chú nội bộ<textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button className="btn btn-primary btn-sm" onClick={() => patch({ admin_note: note }, 'Đã lưu ghi chú.')}>Lưu ghi chú</button>
        </aside>
      </div>
    </>
  )
}

/** Tiền cọc (hàng đặt trước / đơn COD cần cọc): duyệt đã nhận → báo khách; chưa nhận → báo khách kiểm tra lại; sửa số tiền khi chưa nhận. */
function DepositPanel({ o, patch }: { o: O; patch: (b: Record<string, string | number>, ok: string) => Promise<void> }) {
  const dep = Number(o.deposit) || 0
  const st = String(o.deposit_status || '')
  const [edit, setEdit] = useState(false)
  const [amt, setAmt] = useState(String(dep || ''))
  const { confirm } = useUi()
  const label = st === 'paid' ? 'Đã nhận cọc' : st === 'claimed' ? 'Khách báo đã chuyển' : st === 'pending' ? 'Chờ khách chuyển' : 'Không cọc'
  const tone = st === 'paid' ? 'paid' : st === 'claimed' ? 'new' : ''
  async function save() {
    const v = Math.round(Number(amt.replace(/\D/g, '')) || 0)
    await patch({ deposit: v }, v ? `Đã đặt tiền cọc ${formatVnd(v)}.` : 'Đã bỏ yêu cầu cọc.')
    setEdit(false)
  }
  return (
    <div className="dep-panel">
      <div className="dep-top">
        <b>Tiền cọc</b>
        <span className={`badge ${tone}`}>{label}</span>
      </div>
      {edit ? (
        <div className="dep-edit">
          <input type="text" inputMode="numeric" value={amt} onChange={(e) => setAmt(e.target.value)} placeholder="0" aria-label="Số tiền cọc" autoFocus />
          <button className="btn btn-primary btn-sm" type="button" onClick={save}>Lưu</button>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setEdit(false); setAmt(String(dep || '')) }}>Huỷ</button>
        </div>
      ) : (
        <div className="dep-amt">
          {dep > 0 ? <><b>{formatVnd(dep)}</b><span className="muted small">còn thu khi giao {formatVnd(Math.max(Number(o.total) - dep, 0))}</span></> : <span className="muted small">Đơn này không yêu cầu cọc.</span>}
          {st !== 'paid' && <button className="linkbtn" type="button" onClick={() => setEdit(true)}>{dep > 0 ? 'Sửa' : 'Yêu cầu cọc'}</button>}
        </div>
      )}
      {dep > 0 && st === 'paid' && o.deposit_paid_at && <p className="muted small">Duyệt lúc {new Date(String(o.deposit_paid_at)).toLocaleString('vi-VN')}. SPX thu hộ phần còn lại.</p>}
      {dep > 0 && st !== 'paid' && !edit && (
        <div className="chips">
          <button className={`btn btn-sm ${st === 'claimed' ? 'btn-primary' : 'btn-ghost'}`} type="button"
            onClick={async () => (await confirm({ title: `Đã nhận ${formatVnd(dep)} tiền cọc?`, text: `Kiểm tra giao dịch nội dung “COC ${o.code}”. Khách sẽ nhận thông báo; đơn “Mới” chuyển sang “Đã xác nhận”.`, ok: 'Duyệt đã nhận cọc' }))
              && patch({ deposit_status: 'paid' }, 'Đã duyệt cọc và báo cho khách.')}>
            ✓ Duyệt đã nhận cọc
          </button>
          {st === 'claimed' && <button className="btn btn-ghost btn-sm" type="button" onClick={() => patch({ deposit_status: 'pending' }, 'Đã báo khách: chưa nhận được cọc.')}>Chưa nhận được</button>}
        </div>
      )}
      {dep > 0 && st === 'paid' && <button className="linkbtn" type="button" onClick={() => patch({ deposit_status: 'pending' }, 'Đã chuyển về “chờ chuyển cọc”.')}>Huỷ duyệt</button>}
    </div>
  )
}
