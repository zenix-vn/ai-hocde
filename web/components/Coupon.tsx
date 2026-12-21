'use client'

import { useEffect, useState } from 'react'
import { useCart } from './Cart'
import { Icon } from './Icon'
import { formatVnd } from '@/lib/text'
import type { Priced } from './usePriced'

/**
 * Ô "Mã giảm giá" trong khung tạm tính (giỏ hàng và thanh toán). Không dùng <form> để đặt được trong form thanh toán.
 * Mã lưu ở giỏ (localStorage); server tính lại mỗi lần và trả `coupon` (đã áp dụng) hoặc `coupon_error`.
 */
export function CouponBox({ data }: { data: Priced }) {
  const { coupon, setCoupon } = useCart()
  const [txt, setTxt] = useState(coupon)
  const [open, setOpen] = useState(false)
  useEffect(() => setTxt(coupon), [coupon])
  if (!data.coupons_on && !coupon) return null
  if (data.coupon) return (
    <div className="coupon on">
      <Icon name="tag" />
      <span><b>{data.coupon.code}</b> · {data.coupon.desc}{data.coupon.title && <small>{data.coupon.title}</small>}</span>
      <button type="button" className="linkbtn" onClick={() => setCoupon('')}>Bỏ mã</button>
    </div>
  )
  const apply = () => setCoupon(txt)
  if (!open && !coupon) return <button type="button" className="linkbtn coupon-open" onClick={() => setOpen(true)}><Icon name="tag" /> Có mã giảm giá?</button>
  return (
    <div className="coupon">
      <div className="coupon-row">
        <input type="text" aria-label="Mã giảm giá" placeholder="Nhập mã giảm giá" value={txt} maxLength={30} autoCapitalize="characters" autoFocus={open && !coupon}
          onChange={(e) => setTxt(e.target.value.toUpperCase())}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply() } }} />
        <button type="button" className="btn btn-ghost btn-sm" disabled={!txt.trim()} onClick={apply}>Áp dụng</button>
      </div>
      {coupon && data.coupon_error && <p className="err small" role="alert">{data.coupon_error}</p>}
    </div>
  )
}

/** Dòng "Quà tặng" trong bảng tổng: quà đang giữ đã gắn vào đơn, hoặc lý do chưa dùng được. Quà hết hạn/đã dùng → tự bỏ. */
export function GiftRow({ data }: { data: Priced }) {
  const { gift, setGift } = useCart()
  const g = data.gift
  const stale = !!(g && gift && g.token === gift.token && g.status !== 'open')
  useEffect(() => { if (stale) setGift(null) }, [stale, setGift])
  if (!g || !gift || g.token !== gift.token || stale) return null
  if (g.problem) return (
    <div className="gift-line off"><Icon name="gift" /><span><b>Quà: {g.name}</b><small>{g.problem}</small></span></div>
  )
  return (
    <div className="row gift-line"><span><Icon name="gift" /> Quà tặng: <b>{g.name}</b>{g.kind === 'item' && <small>Gửi kèm trong hộp hàng</small>}</span>
      <b>{g.discount ? `−${formatVnd(g.discount)}` : '0 đ'}</b></div>
  )
}

/** Dòng "Giảm giá" trong bảng tổng. */
export function DiscountRow({ data }: { data: Pick<Priced, 'discount' | 'coupon'> }) {
  if (!data.discount) return null
  return <div className="row discount"><span>Giảm giá{data.coupon && <> (<b>{data.coupon.code}</b>)</>}</span><b>−{formatVnd(data.discount)}</b></div>
}
