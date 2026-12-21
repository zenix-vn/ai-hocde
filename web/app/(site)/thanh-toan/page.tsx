'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { usePriced } from '@/components/usePriced'
import { CouponBox, DiscountRow } from '@/components/Coupon'
import { lineKey } from '@/components/Cart'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { call } from '@/lib/client-api'
import { formatVnd, priceLabel } from '@/lib/text'

export default function Checkout() {
  const router = useRouter()
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', province: '', note: '' })
  // SĐT hợp lệ mới gửi kèm để server kiểm tra lượt dùng mã theo SĐT ngay khi xem trước.
  const ph = f.phone.replace(/\D/g, '').replace(/^84(?=\d{9}$)/, '0')
  const { cart, data, err } = usePriced(/^0\d{9}$/.test(ph) ? ph : '')
  const [bank, setBank] = useState(false)
  const [policy, setPolicy] = useState('')
  const [contact, setContact] = useState('')
  const [pay, setPay] = useState<'cod' | 'bank'>('cod')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    call<{ settings: Record<string, string> }>('/api/site').then(({ settings: s }) => {
      setBank(!!(s.shop_bank_bin && s.shop_bank_account)); setPolicy(s.shop_policy); setContact(s.shop_contact)
    }).catch(() => {})
  }, [])

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  const lines = data?.lines ?? []
  const blocked = lines.some((l) => l.problem)
  const digital = !!data?.all_digital            // giỏ chỉ có firmware: không cần địa chỉ/COD
  const total = data?.total ?? 0
  const free = total === 0                       // đơn 0đ: không thanh toán, có link tải ngay
  const method = free ? 'free' : digital ? 'bank' : pay
  const noBank = digital && !free && !bank       // bán firmware có phí mà chưa cấu hình ngân hàng

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || blocked || noBank || cart.items.length === 0) return
    setBusy(true); setError('')
    try {
      const r = await call<{ code: string }>('/api/shop/checkout', { method: 'POST', json: { ...f, payment_method: method, items: cart.items, coupon: data?.coupon?.code ?? '' } })
      cart.clear()
      router.push(`/don-hang/${r.code}?phone=${encodeURIComponent(f.phone)}&new=1`)
    } catch (ex) {
      setError((ex as Error).message); setBusy(false)
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  if (!cart.ready || (!data && !err)) return <main id="main"><div className="page-head"><div className="wrap"><h1>Đặt <span>hàng</span></h1><p className="muted">Đang tải…</p></div></div></main>
  if (lines.length === 0) return <main id="main"><div className="page-head"><div className="wrap"><h1>Đặt <span>hàng</span></h1><div className="card empty">Giỏ hàng trống. <Link href="/cua-hang">Vào cửa hàng</Link></div></div></div></main>

  return (
    <main id="main">
      <div className="page-head"><div className="wrap">
        <Crumb items={[{ label: 'Giỏ hàng', href: '/gio-hang' }, { label: free && digital ? 'Nhận firmware' : 'Đặt hàng' }]} />
        <h1>{free && digital ? <>Nhận <span>firmware</span></> : <>Đặt <span>hàng</span></>}</h1>
      </div></div>
      <section className="tight"><div className="wrap">
        {(error || err) && <div className="callout warn" role="alert">{error || err}</div>}
        <form className="cart-grid" onSubmit={submit}>
          <div className="card form">
            <h3>{digital ? 'Thông tin của bạn' : 'Thông tin nhận hàng'}</h3>
            <label>Họ và tên<input type="text" required autoComplete="name" value={f.name} onChange={set('name')} maxLength={80} /></label>
            <label>Số điện thoại<input type="text" required inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="09xxxxxxxx" maxLength={20} /></label>
            <label>Email (không bắt buộc){digital && <small className="help"> — tải lại bất cứ lúc nào bằng mã đơn + SĐT</small>}<input type="text" inputMode="email" autoComplete="email" value={f.email} onChange={set('email')} maxLength={120} /></label>
            {!digital && <>
              <label>Địa chỉ (số nhà, đường, phường/xã, quận/huyện)<input type="text" required autoComplete="street-address" value={f.address} onChange={set('address')} maxLength={250} /></label>
              <label>Tỉnh / thành phố<input type="text" autoComplete="address-level1" value={f.province} onChange={set('province')} maxLength={80} /></label>
            </>}
            <label>Ghi chú<textarea rows={3} value={f.note} onChange={set('note')} maxLength={500} /></label>
            <h3>Thanh toán</h3>
            {free && <div className="callout">Đơn <b>0đ</b> — không cần thanh toán.{digital ? ' Link tải về hiện ngay sau khi bạn bấm xác nhận.' : ' Cửa hàng sẽ liên hệ xác nhận và giao hàng.'}</div>}
            {!free && digital && (bank
              ? <div className="callout">Thanh toán bằng <b>chuyển khoản</b>: sau khi đặt, bạn sẽ thấy <b>mã QR</b> và nội dung chuyển khoản tạo sẵn theo đơn. Link tải được mở sau khi cửa hàng xác nhận đã nhận tiền.</div>
              : <div className="callout warn">Cửa hàng chưa bật chuyển khoản nên chưa bán được firmware có phí. Vui lòng liên hệ cửa hàng.</div>)}
            {!free && !digital && <label className="radio-card"><input type="radio" name="pay" checked={pay === 'cod'} onChange={() => setPay('cod')} /> Thanh toán khi nhận hàng (COD)</label>}
            {!free && !digital && bank && <label className="radio-card"><input type="radio" name="pay" checked={pay === 'bank'} onChange={() => setPay('bank')} /> Chuyển khoản ngân hàng (quét mã VietQR ở bước sau)</label>}
            {policy && <p className="muted small">{policy}</p>}
            {contact && <p className="muted small">{contact}</p>}
          </div>
          <aside className="card sum-box">
            <h3>Đơn hàng</h3>
            {lines.map((l) => (
              <div key={lineKey(l.id, l.v)} className="row small"><span>{l.name}{l.variant && <em className="muted"> ({l.variant})</em>}{!l.digital && ` × ${l.qty}`}{l.problem && <em className="err"> — {l.problem}</em>}</span><b>{priceLabel(l.line_total)}</b></div>
            ))}
            <div className="row"><span>Tạm tính</span><b>{formatVnd(data!.subtotal)}</b></div>
            {!digital && <div className="row"><span>Vận chuyển</span><b>{data!.shipping_fee ? formatVnd(data!.shipping_fee) : 'Miễn phí'}</b></div>}
            <DiscountRow data={data!} />
            <div className="row total"><span>Tổng cộng</span><b>{priceLabel(data!.total)}</b></div>
            <CouponBox data={data!} />
            <button className="btn btn-primary btn-block btn-lg" disabled={busy || blocked || noBank}>{busy ? 'Đang gửi…' : free && digital ? 'Nhận firmware' : 'Đặt hàng'}</button>
            <Link className="btn btn-ghost btn-block" href="/gio-hang"><Icon name="arrow-left" /> Sửa giỏ hàng</Link>
          </aside>
        </form>
      </div></section>
    </main>
  )
}
