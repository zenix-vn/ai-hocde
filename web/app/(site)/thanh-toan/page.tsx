'use client'

import { RichText } from '@/components/RichText'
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
import { formatVnd, preorderWhen, priceLabel } from '@/lib/text'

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
  // Đã đăng nhập Google: lấy thông tin giao hàng đã lưu trong tài khoản (ưu tiên hơn bản nhớ trên máy).
  const [user, setUser] = useState<{ email: string; name: string } | null | undefined>(undefined)
  const [google, setGoogle] = useState(false)
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(SHIP_KEY) || 'null')
      if (v && typeof v === 'object') setF((o) => ({ ...o, ...pick(v) }))
    } catch {}
    call<{ user: { email: string; name: string } | null; google: boolean }>('/api/account/me').then(async (m) => {
      setUser(m.user); setGoogle(m.google)
      if (!m.user) return
      const p = await call<Record<string, string | number>>('/api/account/profile').catch(() => null)
      if (!p) return
      setF((o) => ({
        ...o,
        name: String(p.ship_name || o.name || p.name || ''), phone: String(p.phone || o.phone || ''), email: o.email || String(p.email || ''),
        ...(Number(p.province_code) && Number(p.ward_code)
          ? { address: String(p.address), province: String(p.province), ward: String(p.ward), province_code: Number(p.province_code), ward_code: Number(p.ward_code) }
          : {}),
      }))
    }).catch(() => setUser(null))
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
  // Hàng cần đặt cọc: chỉ khi trả khi nhận hàng; chuyển khoản toàn bộ thì không cần cọc riêng.
  const needDep = data?.deposit ?? 0
  const dep = method === 'cod' ? needDep : 0
  const noDepBank = dep > 0 && !bank
  const preorder = lines.some((l) => l.preorder)
  const begun = useRef(false)
  useEffect(() => {
    if (begun.current || !lines.length) return
    begun.current = true
    track('begin_checkout', { currency: 'VND', value: total, coupon: data?.coupon?.code, items: gaItems(lines) })
  }, [lines, total, data])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (busy || blocked || noBank || noDepBank || cart.items.length === 0) return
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
            <label>Email (không bắt buộc)<small className="help"> — để nhận thông báo đơn{digital && '; tải lại bất cứ lúc nào bằng mã đơn + SĐT'}</small><input type="text" inputMode="email" autoComplete="email" value={f.email} onChange={set('email')} maxLength={120} /></label>
            {!digital && <>
              <VnAddress invalid={bad} value={{ province_code: f.province_code, ward_code: f.ward_code, province: f.province, ward: f.ward }}
                onChange={(v: VnAddr) => { setF((o) => ({ ...o, ...v })); if (bad && (bad === 'province' ? v.province_code : v.ward_code)) { setBad(''); setError('') } }} />
              <label>Số nhà, tên đường (hoặc thôn, xóm, ấp)<input type="text" required autoComplete="address-line1" value={f.address} onChange={set('address')} placeholder="VD: 12 Nguyễn Trãi" maxLength={250} /></label>
              <p className="addr-note">Địa chỉ theo đơn vị hành chính mới (2 cấp, từ 01/07/2025): không cần ghi quận/huyện.</p>
            </>}
            <label>Ghi chú<textarea rows={3} value={f.note} onChange={set('note')} maxLength={500} /></label>
            {preorder && (
              <div className="callout dep-box">
                <b>Đơn có hàng đặt trước, chưa có sẵn để giao ngay.</b>
                <ul className="dep-steps">
                  {lines.filter((l) => l.preorder).map((l) => (
                    <li key={lineKey(l.id, l.v)}><b>{l.name}</b>: {preorderWhen(l.preorder_note) || 'cửa hàng sẽ báo thời gian có hàng sau khi nhận đơn'}</li>
                  ))}
                </ul>
                <p className="muted small">Thời gian trên chưa gồm vận chuyển.</p>
              </div>)}
            <h3>Thanh toán</h3>
            {free && <div className="callout">Đơn <b>0đ</b> — không cần thanh toán.{digital ? ' Link tải về hiện ngay sau khi bạn bấm xác nhận.' : ' Cửa hàng sẽ liên hệ xác nhận và giao hàng.'}</div>}
            {!free && digital && (bank
              ? <div className="callout">Thanh toán bằng <b>chuyển khoản</b>: sau khi đặt, bạn sẽ thấy <b>mã QR</b> và nội dung chuyển khoản tạo sẵn theo đơn. Link tải được mở sau khi cửa hàng xác nhận đã nhận tiền.</div>
              : <div className="callout warn">Cửa hàng chưa bật chuyển khoản nên chưa bán được firmware có phí. Vui lòng liên hệ cửa hàng.</div>)}
            {!free && !digital && <label className="radio-card"><input type="radio" name="pay" checked={pay === 'cod'} onChange={() => setPay('cod')} /> {needDep > 0 ? <>Đặt cọc {formatVnd(needDep)}, còn lại trả khi nhận hàng</> : 'Thanh toán khi nhận hàng (COD)'}</label>}
            {!free && !digital && bank && <label className="radio-card"><input type="radio" name="pay" checked={pay === 'bank'} onChange={() => setPay('bank')} /> {needDep > 0 ? 'Chuyển khoản toàn bộ (không cần cọc riêng)' : 'Chuyển khoản ngân hàng (quét mã VietQR ở bước sau)'}</label>}
            {dep > 0 && (noDepBank
              ? <div className="callout warn">Đơn có hàng cần đặt cọc nhưng cửa hàng chưa bật chuyển khoản. Vui lòng liên hệ cửa hàng để đặt.</div>
              : <div className="callout dep-box">
                <b>Đơn có {preorder ? 'hàng đặt trước' : 'sản phẩm'} cần đặt cọc {formatVnd(dep)}.</b>
                <ol className="dep-steps">
                  <li>Bấm <b>Đặt hàng</b> — trang đơn hiện mã VietQR với số tiền và nội dung <code>COC mã-đơn</code>.</li>
                  <li>Chuyển khoản rồi bấm <b>Tôi đã chuyển cọc</b>.</li>
                  <li>Cửa hàng xác nhận và báo vào trang cá nhân của bạn. Còn lại <b>{formatVnd(Math.max(total - dep, 0))}</b> trả khi nhận hàng.</li>
                </ol>
              </div>)}
            {(needDep > 0 || preorder) && user === null && google && (
              <div className="callout acct-nudge">
                <span><b>Đăng nhập Google</b> để nhận thông báo khi cửa hàng xác nhận cọc và hàng về, xem lại đơn bất cứ lúc nào.</span>
                <a className="btn btn-ghost btn-sm" href="/api/account/login?next=/thanh-toan"><Icon name="user" /> Đăng nhập</a>
              </div>)}
            {user && (needDep > 0 || preorder) && <p className="muted small"><Icon name="check-circle" /> Đơn sẽ lưu vào tài khoản <b>{user.email}</b> — thông báo hiện ở <Link href="/tai-khoan#thong-bao">trang cá nhân</Link>.</p>}
            <RichText className="muted small co-note" html={policy} />
            <RichText className="muted small co-note" html={contact} />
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
            {dep > 0 && <>
              <div className="row dep"><span>Đặt cọc trước</span><b>{formatVnd(dep)}</b></div>
              <div className="row small"><span>Trả khi nhận hàng</span><b>{formatVnd(Math.max(total - dep, 0))}</b></div>
            </>}
            <CouponBox data={data!} />
            <button className="btn btn-primary btn-block btn-lg" disabled={busy || blocked || noBank || noDepBank}>{busy ? 'Đang gửi…' : free && digital ? 'Nhận firmware' : 'Đặt hàng'}</button>
            <Link className="btn btn-ghost btn-block" href="/gio-hang"><Icon name="arrow-left" /> Sửa giỏ hàng</Link>
            <SellerMini x={seller} digital={digital} />
          </aside>
          <div className="mcheckout" role="region" aria-label="Đặt hàng">
            <div className="mco-sum"><small>Tổng cộng</small><b>{priceLabel(data!.total)}</b>{dep > 0 && <small className="mco-ship">Cọc trước {formatVnd(dep)}</small>}</div>
            <button className="btn btn-primary" disabled={busy || blocked || noBank || noDepBank}>{busy ? 'Đang gửi…' : free && digital ? 'Nhận firmware' : 'Đặt hàng'}</button>
          </div>
        </form>
      </div></section>
    </main>
  )
}
