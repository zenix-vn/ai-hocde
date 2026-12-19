'use client'

import { useEffect, useState } from 'react'
import { useCart } from './Cart'
import { call } from '@/lib/client-api'

export interface Line { id: number; slug: string; name: string; icon: string; image: string; price: number; qty: number; line_total: number; available?: number; problem?: string; digital?: boolean }
export interface Priced { lines: Line[]; subtotal: number; shipping_fee: number; total: number; free_ship_over: number; all_digital?: boolean }

export function usePriced() {
  const cart = useCart()
  const [data, setData] = useState<Priced | null>(null)
  const [err, setErr] = useState('')
  const key = JSON.stringify(cart.items)
  useEffect(() => {
    if (!cart.ready) return
    if (cart.items.length === 0) { setData({ lines: [], subtotal: 0, shipping_fee: 0, total: 0, free_ship_over: 0 }); return }
    let live = true
    call<Priced>('/api/shop/cart/price', { method: 'POST', json: { items: cart.items } })
      .then((d) => {
        if (!live) return
        setData(d); setErr('')
        // dọn sản phẩm đã ngừng bán khỏi giỏ
        const ids = new Set(d.lines.map((l) => l.id))
        for (const it of cart.items) if (!ids.has(it.id)) cart.remove(it.id)
      })
      .catch((e) => live && setErr(e.message))
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, cart.ready])
  return { cart, data, err }
}
