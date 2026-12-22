'use client'

import { useEffect, useState } from 'react'
import { lineKey, useCart, type GiftClaim } from './Cart'
import { call } from '@/lib/client-api'

export interface Line { id: number; v: number; slug: string; name: string; variant?: string; icon: string; image: string; price: number; qty: number; line_total: number; available?: number; problem?: string; digital?: boolean
  /** Hàng đặt trước (không trừ kho) + ghi chú thời gian về hàng; deposit: tiền cọc / 1 sản phẩm. */
  preorder?: boolean; preorder_note?: string; deposit?: number }
export interface Priced {
  lines: Line[]; subtotal: number; shipping_fee: number; discount: number; total: number; free_ship_over: number; all_digital?: boolean
  /** Tổng tiền cọc nếu trả khi nhận hàng (0 = không cần cọc); bank_on: cửa hàng đã bật chuyển khoản. */
  deposit?: number; bank_on?: boolean
  coupons_on?: boolean; coupon?: { code: string; title: string; desc: string }; coupon_error?: string
  /** Quà đang giữ: discount (đã trừ vào total) hoặc problem (chưa dùng được, vì sao). */
  gift?: GiftClaim & { discount?: number; problem?: string }; gift_discount?: number
}

/** Giá giỏ hàng tính ở server (kèm mã giảm giá đang nhập). `phone`: để kiểm tra giới hạn lượt theo SĐT ở bước thanh toán. */
export function usePriced(phone = '') {
  const cart = useCart()
  const [data, setData] = useState<Priced | null>(null)
  const [err, setErr] = useState('')
  const giftToken = cart.gift?.token ?? ''
  const key = JSON.stringify([cart.items, cart.coupon, phone, giftToken])
  useEffect(() => {
    if (!cart.ready) return
    if (cart.items.length === 0) { setData({ lines: [], subtotal: 0, shipping_fee: 0, discount: 0, total: 0, free_ship_over: 0 }); return }
    let live = true
    const t = setTimeout(() => {
      call<Priced>('/api/shop/cart/price', { method: 'POST', json: { items: cart.items, coupon: cart.coupon, phone, gift: giftToken } })
        .then((d) => {
          if (!live) return
          setData(d); setErr('')
          // dọn sản phẩm/phân loại đã ngừng bán khỏi giỏ
          const keys = new Set(d.lines.map((l) => lineKey(l.id, l.v)))
          for (const it of cart.items) if (!keys.has(lineKey(it.id, it.v))) cart.remove(it.id, it.v)
        })
        .catch((e) => live && setErr(e.message))
    }, phone ? 400 : 0) // gõ SĐT: chờ dừng tay rồi mới hỏi lại
    return () => { live = false; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cart.ready])
  return { cart, data, err }
}
