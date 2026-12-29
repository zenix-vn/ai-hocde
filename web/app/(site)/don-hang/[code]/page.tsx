'use client'

import Link from 'next/link'
import { useParams, useSearchParams } from 'next/navigation'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd, priceLabel } from '@/lib/text'
import FwDelivery, { type Deliver } from '@/components/FwDelivery'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { SaveOrder } from '@/components/Nudge'
import { bankName, vietqrUrl } from '@/lib/vietqr'
import { STATUS_LABEL } from '@/lib/status'

interface Order { code: string; status: string; customer_name: string; phone: string; address: string; ward?: string; province: string; note: string; payment_method: string; payment_status: string; subtotal: number; shipping_fee: number; discount?: number; coupon_code?: string; gift_name?: string; gift_discount?: number; total: number; created_at: string; spx_tracking?: string }
interface Dep { amount: number; status: '' | 'pending' | 'claimed' | 'paid'; label: string; rest: number; bank_bin?: string; account_no?: string; account_name?: string; note?: string }
interface Pay { method: 'cod' | 'bank' | 'free'; bank_bin?: string; account_no?: string; account_name?: string; amount?: number; note?: string; paid?: boolean }

export default function OrderPage() {
  const { code } = useParams<{ code: string }>()
  const sp = useSearchParams()
  const phone = sp.get('phone') ?? ''
  const isNew = sp.get('new') === '1'
  const [data, setData] = useState<{ order: Order; items: { name: string; price: number; qty: number; firmware_id: number }[]; payment: Pay; digital: boolean; linked?: boolean; entitled: boolean; claimed: boolean; deliver?: Deliver[]; tracking_url?: string; deposit?: Dep | null } | null>(null)
  const [err, setErr] = useState('')
  const [claiming, setClaiming] = useState(false)
  const [depBusy, setDepBusy] = useState(false)

  useEffect(() => {
    const load = () => call<typeof data>(`/api/shop/orders/${encodeURIComponent(code)}?phone=${encodeURIComponent(phone)}`)
      .then(setData).catch(() => setErr('Không tìm thấy đơn hàng. Kiểm tra lại mã đơn và số điện thoại.'))
    load()
    // Đơn số đang chờ xác nhận chuyển khoản: tự kiểm tra lại để link tải hiện ngay khi admin xác nhận.
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 15000)
    return () => clearInterval(t)
  }, [code, phone])

  async function claim() {
    setClaiming(true)
    try {
      await call(`/api/shop/orders/${encodeURIComponent(code)}/claim`, { method: 'POST', json: { phone } })
      setData((d) => (d ? { ...d, claimed: true } : d))
    } catch (e) { setErr((e as Error).message) }
    setClaiming(false)
  }

  async function claimDeposit() {
    setDepBusy(true)
    try {
      await call(`/api/shop/orders/${encodeURIComponent(code)}/deposit-claim`, { method: 'POST', json: { phone } })
      setData((d) => (d && d.deposit ? { ...d, deposit: { ...d.deposit, status: 'claimed', label: 'Đã báo chuyển cọc' } } : d))
    } catch (e) { setErr((e as Error).message) }
    setDepBusy(false)
  }

  if (err) return <main id="main"><div className="page-head"><div className="wrap"><h1>Đơn <span>hàng</span></h1><div className="callout warn" role="alert">{err}</div><Link className="btn btn-ghost" href="/tra-cuu-don-hang">Tra cứu lại</Link></div></div></main>
  if (!data) return <main id="main"><div className="page-head"><div className="wrap"><h1>Đơn <span>hàng</span></h1><p className="muted">Đang tải…</p></div></div></main>
  const { order: o, items, payment: p, digital, entitled, claimed } = data
  const waiting = digital && !entitled && o.status !== 'cancelled'
  const dp = data.deposit && o.status !== 'cancelled' ? data.deposit : null
  const depQr = dp && dp.status !== 'paid' ? vietqrUrl(dp.bank_bin ?? '', dp.account_no ?? '', dp.account_name ?? '', dp.amount, dp.note ?? '') : null
  const qr = p.method === 'bank' && !p.paid && o.status !== 'cancelled' ? vietqrUrl(p.bank_bin ?? '', p.account_no ?? '', p.account_name ?? '', p.amount ?? 0, p.note ?? '') : null
  return (
    <main id="main">
      <div className="page-head"><div className="wrap">
        {isNew && (entitled
          ? <div className="callout"><b>Xong rồi!</b> Bạn có thể <b>nạp firmware ngay trên trình duyệt</b> ở bên dưới. Hãy lưu lại mã đơn <b>{o.code}</b> và số điện thoại để quay lại nạp/tải khi cần.</div>
          : <div className="callout"><b>Đặt hàng thành công!</b> {digital ? 'Hãy chuyển khoản theo mã QR bên dưới — link tải sẽ hiện ngay trên trang này khi cửa hàng xác nhận đã nhận tiền.' : dp ? 'Hãy chuyển khoản tiền cọc theo mã QR bên dưới để cửa hàng giữ hàng cho bạn.' : 'Chúng tôi sẽ liên hệ xác nhận qua số điện thoại của bạn.'} Hãy lưu lại mã đơn bên dưới.</div>)}
        <h1>Đơn hàng <span>{o.code}</span></h1>
        <div className="chips"><span className="chip">{STATUS_LABEL[o.status] ?? o.status}</span>
          {dp && <span className={`chip dep-${dp.status}`}>{dp.status === 'paid' ? 'Đã nhận cọc' : dp.status === 'claimed' ? 'Chờ cửa hàng xác nhận cọc' : 'Chờ chuyển cọc'} · {formatVnd(dp.amount)}</span>}
          <span className="chip">{o.payment_method === 'free' ? 'Miễn phí' : o.payment_method === 'bank' ? (o.payment_status === 'paid' ? 'Đã chuyển khoản' : 'Chờ chuyển khoản') : 'Thanh toán khi nhận hàng'}</span>
          {o.spx_tracking && o.status !== 'cancelled' && (data.tracking_url
            ? <a className="chip" href={data.tracking_url} target="_blank" rel="noreferrer">SPX Express · mã vận đơn <b>{o.spx_tracking}</b> ↗</a>
            : <span className="chip">SPX Express · mã vận đơn <b>{o.spx_tracking}</b></span>)}</div>
      </div></div>
      <section className="tight"><div className="wrap cart-grid">
        <div>
          {dp && dp.status === 'paid' && <div className="callout" style={{ marginTop: 0 }}><Icon name="check-circle" /> Cửa hàng đã nhận <b>{formatVnd(dp.amount)}</b> tiền cọc. Còn lại <b>{formatVnd(dp.rest)}</b> thanh toán khi nhận hàng.</div>}
          {depQr && dp && (
            <div className="card qr-box dep-box" style={{ marginBottom: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={depQr} alt="Mã VietQR chuyển tiền cọc" width={240} height={240} />
              <div>
                <h3>Chuyển cọc {formatVnd(dp.amount)}</h3>
                <table><tbody>
                  <tr><th>Ngân hàng</th><td>{bankName(dp.bank_bin ?? '')}</td></tr>
                  <tr><th>Số tài khoản</th><td><code>{dp.account_no}</code></td></tr>
                  {dp.account_name && <tr><th>Chủ tài khoản</th><td>{dp.account_name}</td></tr>}
                  <tr><th>Nội dung</th><td><code>{dp.note}</code></td></tr>
                  <tr><th>Còn lại</th><td>{formatVnd(dp.rest)} — trả khi nhận hàng</td></tr>
                </tbody></table>
                {dp.status === 'claimed'
                  ? <div className="callout" style={{ margin: '8px 0 0' }}><Icon name="check-circle" /> Đã báo cho cửa hàng. Bạn sẽ nhận thông báo ở <Link href="/tai-khoan#thong-bao">trang cá nhân</Link> khi cửa hàng xác nhận (trang này cũng tự cập nhật).</div>
                  : <>
                    <p className="muted small">Quét mã bằng app ngân hàng — số tiền và nội dung đã điền sẵn. Chuyển xong bấm nút bên dưới.</p>
                    <button className="btn btn-primary" onClick={claimDeposit} disabled={depBusy || !phone}>{depBusy ? 'Đang gửi…' : <><Icon name="check" /> Tôi đã chuyển cọc</>}</button>
                  </>}
              </div>
            </div>
          )}
          {qr && p.method === 'bank' && (
            <div className="card qr-box" style={{ marginBottom: 18 }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Mã VietQR" width={240} height={240} />
              <div>
                <h3>Chuyển khoản {formatVnd(p.amount ?? 0)}</h3>
                <table><tbody>
                  <tr><th>Ngân hàng</th><td>{bankName(p.bank_bin ?? '')}</td></tr>
                  <tr><th>Số tài khoản</th><td><code>{p.account_no}</code></td></tr>
                  {p.account_name && <tr><th>Chủ tài khoản</th><td>{p.account_name}</td></tr>}
                  <tr><th>Nội dung</th><td><code>{p.note}</code></td></tr>
                </tbody></table>
                <p className="muted small">Vui lòng giữ đúng nội dung chuyển khoản để đơn được xác nhận nhanh.</p>
                {digital && (claimed
                  ? <div className="callout" style={{ margin: '8px 0 0' }}><Icon name="check-circle" /> Đã báo cho cửa hàng. Link tải sẽ tự hiện ở đây sau khi được xác nhận (trang tự cập nhật).</div>
                  : <button className="btn btn-primary" onClick={claim} disabled={claiming}>{claiming ? 'Đang gửi…' : <><Icon name="check" /> Tôi đã chuyển khoản</>}</button>)}
              </div>
            </div>
          )}
          {waiting && !qr && <div className="callout" style={{ marginBottom: 18 }}>Đơn đang chờ cửa hàng xác nhận thanh toán. Link tải sẽ hiện ở đây ngay sau đó.</div>}
          {entitled && data.deliver && data.deliver.length > 0 && (
            <div style={{ marginBottom: 18 }}>
              <h2 style={{ margin: '0 0 12px', fontSize: '1.2rem' }}>Tải về</h2>
              <div className="grid" style={{ gap: 14 }}>{data.deliver.map((d, i) => <FwDelivery key={i} d={d} />)}</div>
            </div>
          )}
          {o.status !== 'cancelled' && <SaveOrder code={o.code} phone={phone} linked={!!data.linked} digital={digital} />}
          <div className="card">
            <h3>Sản phẩm</h3>
            <table><tbody>
              {items.map((i, k) => <tr key={k}><td>{i.name}{i.firmware_id ? '' : ` × ${i.qty}`}</td><td style={{ textAlign: 'right' }}>{priceLabel(i.price * i.qty)}</td></tr>)}
            </tbody></table>
          </div>
        </div>
        <aside className="card sum-box">
          <h3>{o.address ? 'Giao đến' : 'Khách hàng'}</h3>
          <p>{o.customer_name}<br />{o.phone}{o.address && <><br />{[o.address, o.ward, o.province].filter(Boolean).join(', ')}</>}</p>
          {o.note && <p className="muted small">Ghi chú: {o.note}</p>}
          <div className="row"><span>Tạm tính</span><b>{formatVnd(o.subtotal)}</b></div>
          {o.address && <div className="row"><span>Vận chuyển</span><b>{o.shipping_fee ? formatVnd(o.shipping_fee) : 'Miễn phí'}</b></div>}
          {!!o.discount && <div className="row discount"><span>Giảm giá{o.coupon_code && <> (<b>{o.coupon_code}</b>)</>}</span><b>−{formatVnd(o.discount)}</b></div>}
          {!!o.gift_discount && <div className="row discount"><span>Quà tặng: {o.gift_name}</span><b>−{formatVnd(o.gift_discount)}</b></div>}
          <div className="row total"><span>Tổng cộng</span><b>{priceLabel(o.total)}</b></div>
          {dp && <>
            <div className="row dep"><span>Tiền cọc{dp.status === 'paid' ? ' (đã nhận)' : ''}</span><b>{formatVnd(dp.amount)}</b></div>
            <div className="row small"><span>Trả khi nhận hàng</span><b>{formatVnd(dp.rest)}</b></div>
          </>}
          <Link className="btn btn-ghost btn-block" href="/cua-hang">Tiếp tục mua sắm</Link>
        </aside>
      </div></section>
    </main>
  )
}
