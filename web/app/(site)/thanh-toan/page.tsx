'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { usePriced } from '@/components/usePriced'
import { CouponBox, DiscountRow, GiftRow } from '@/components/Coupon'
import { lineKey } from '@/components/Cart'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { SellerMini } from '@/components/Seller'
import { useSeller } from '@/components/SellerContext'
import VnAddress, { type VnAddr } from '@/components/VnAddress'
import { call } from '@/lib/client-api'
import { gaItems, track } from '@/lib/ga'
import { formatVnd, priceLabel } from '@/lib/text'

const SHIP_KEY = 'aihd-ship'
const SHIP_FIELDS = ['name', 'phone', 'email', 'address', 'province', 'ward', 'province_code', 'ward_code'] as const
function pick(v: Record<string, unknown>) {
  const o: Record<string, string | number> = {}
  for (const k of SHIP_FIELDS) if (typeof v[k] === (k.endsWith('_code') ? 'number' : 'string')) o[k] = v[k] as string | number
  return o
}

export default function Checkout() {
  const router = useRouter()
  const seller = useSeller()
  const [f, setF] = useState({ name: '', phone: '', email: '', address: '', province: '', ward: '', province_code: 0, ward_code: 0, note: '' })
  const [bad, setBad] = useState<'province' | 'ward' | ''>('')
  // nhớ thông tin nhận hàng của lần đặt trước (chỉ trên máy này)
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SHIP_KEY) || 'null')
      if (v && typeof v === 'object') setF((o) => ({ ...o, ...pick(v) }))
    } catch {}
  }, [])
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
  const begun = useRef(false)
  useEffect(() => {
    if (begun.current || !lines.length) return
    begun.current = true
    track('begin_checkout', { currency: 'VND', value: total, coupon: data?.coupon?.code, items: gaItems(lines) })
  }, [lines, total, data])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || blocked || noBank || cart.items.length === 0) return
    if (!digital && (!f.province_code || !f.ward_code)) {
      const which = !f.province_code ? 'province' : 'ward'
      setBad(which); setError(which === 'province' ? 'Vui lòng chọn tỉnh / thành phố.' : 'Vui lòng chọn phường / xã.')
      document.querySelectorAll<HTMLInputElement>('.vn-addr [role=combobox]')[which === 'province' ? 0 : 1]?.focus()
      return
    }
    setBusy(true); setError('')
    try {
      // Quà đang giữ: chỉ gửi khi dùng được cho đơn này (chưa dùng được thì giữ lại cho lần sau).
      const giftTok = data?.gift && !data.gift.problem && data.gift.token === cart.gift?.token ? data.gift.token : ''
      const r = await call<{ code: string }>('/api/shop/checkout', { method: 'POST', json: { ...f, payment_method: method, items: cart.items, coupon: data?.coupon?.code ?? '', gift: giftTok } })
      if (giftTok) cart.setGift(null)
      track('purchase', { transaction_id: r.code, currency: 'VND', value: total, shipping: data?.shipping_fee ?? 0, coupon: data?.coupon?.code, payment_type: method, items: gaItems(lines) })
      try { localStorage.setItem(SHIP_KEY, JSON.stringify(pick(f))) } catch {}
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
        <Crumb ld={false} items={[{ label: 'Giỏ hàng', href: '/gio-hang' }, { label: free && digital ? 'Nhận firmware' : 'Đặt hàng' }]} />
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
              <VnAddress invalid={bad} value={{ province_code: f.province_code, ward_code: f.ward_code, province: f.province, ward: f.ward }}
                onChange={(v: VnAddr) => { setF((o) => ({ ...o, ...v })); if (bad && (bad === 'province' ? v.province_code : v.ward_code)) { setBad(''); setError('') } }} />
              <label>Số nhà, tên đường (hoặc thôn, xóm, ấp)<input type="text" required autoComplete="address-line1" value={f.address} onChange={set('address')} placeholder="VD: 12 Nguyễn Trãi" maxLength={250} /></label>
              <p className="addr-note">Địa chỉ theo đơn vị hành chính mới (2 cấp, từ 01/07/2025): không cần ghi quận/huyện.</p>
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
            <GiftRow data={data!} />
            <div className="row total"><span>Tổng cộng</span><b>{priceLabel(data!.total)}</b></div>
            <CouponBox data={data!} />
            <button className="btn btn-primary btn-block btn-lg" disabled={busy || blocked || noBank}>{busy ? 'Đang gửi…' : free && digital ? 'Nhận firmware' : 'Đặt hàng'}</button>
            <Link className="btn btn-ghost btn-block" href="/gio-hang"><Icon name="arrow-left" /> Sửa giỏ hàng</Link>
            <SellerMini x={seller} digital={digital} />
          </aside>
        </form>
      </div></section>
    </main>
  )
}
