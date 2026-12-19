'use client'

import Link from 'next/link'
import { Icon } from './Icon'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartItem { id: number; qty: number }
const KEY = 'aihd_cart_v1'

interface Ctx {
  items: CartItem[]
  count: number
  ready: boolean
  add: (id: number, qty?: number) => void
  /** Thêm nhiều món một lần (gói mua kèm). Món số chỉ 1 bản. */
  addMany: (list: { id: number; qty?: number; digital?: boolean }[]) => void
  setQty: (id: number, qty: number) => void
  remove: (id: number) => void
  clear: () => void
}
const CartCtx = createContext<Ctx | null>(null)

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
      if (Array.isArray(raw)) setItems(raw.filter((x) => Number.isInteger(x?.id) && x.qty > 0).slice(0, 50))
    } catch { /* giỏ hỏng → bỏ */ }
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) try { setItems(JSON.parse(e.newValue ?? '[]')) } catch { /* bỏ */ }
    }
    window.addEventListener('storage', onStorage) // đồng bộ nhiều tab
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const commit = useCallback((next: CartItem[]) => {
    setItems(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }, [])

  const value = useMemo<Ctx>(() => ({
    items, ready,
    count: items.reduce((n, i) => n + i.qty, 0),
    add: (id, qty = 1) => {
      const cur = items.find((i) => i.id === id)
      commit(cur ? items.map((i) => (i.id === id ? { id, qty: Math.min(99, i.qty + qty) } : i)) : [...items, { id, qty: Math.min(99, qty) }])
    },
    addMany: (list) => {
      let next = items
      for (const { id, qty = 1, digital } of list) {
        const cur = next.find((i) => i.id === id)
        next = cur
          ? next.map((i) => (i.id === id ? { id, qty: digital ? 1 : Math.min(99, i.qty + qty) } : i))
          : [...next, { id, qty: digital ? 1 : Math.min(99, qty) }]
      }
      commit(next)
    },
    setQty: (id, qty) => commit(qty < 1 ? items.filter((i) => i.id !== id) : items.map((i) => (i.id === id ? { id, qty: Math.min(99, qty) } : i))),
    remove: (id) => commit(items.filter((i) => i.id !== id)),
    clear: () => commit([]),
  }), [items, ready, commit])

  return <CartCtx.Provider value={value}>{children}</CartCtx.Provider>
}

export function useCart(): Ctx {
  const c = useContext(CartCtx)
  if (!c) throw new Error('useCart ngoài CartProvider')
  return c
}

export function CartBadge() {
  const { count } = useCart()
  return (
    <Link className="icon-btn" href="/gio-hang" aria-label={`Giỏ hàng, ${count} sản phẩm`}>
      <Icon name="cart" />{count > 0 && <b className="cart-count">{count}</b>}
    </Link>
  )
}

export function AddToCart({ id, disabled, big, digital, free }: { id: number; disabled?: boolean; big?: boolean; digital?: boolean; free?: boolean }) {
  const { add, items, setQty: setCartQty } = useCart()
  const router = useRouter()
  const [qty, setQty] = useState(1)
  const [done, setDone] = useState(false)
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(false), 2200); return () => clearTimeout(t) } }, [done])
  if (disabled) return <button className="btn btn-ghost btn-block" disabled>Hết hàng</button>
  if (digital) {
    // Sản phẩm số: mỗi đơn một bản. Miễn phí → đi thẳng tới thanh toán (đơn 0đ có link tải ngay).
    const inCart = items.some((i) => i.id === id)
    return (
      <div className="add-row">
        <button type="button" className="btn btn-primary btn-block"
          onClick={() => { if (!inCart) add(id, 1); else setCartQty(id, 1); if (free) router.push('/thanh-toan'); else setDone(true) }}>
          {free ? <><Icon name="download" /> Nhận miễn phí</> : done || inCart ? <><Icon name="check" /> Đã trong giỏ</> : <><Icon name="cart" /> Thêm vào giỏ</>}
        </button>
        {!free && inCart && <Link className="btn btn-ghost" href="/gio-hang">Xem giỏ</Link>}
      </div>
    )
  }
  return (
    <div className="add-row">
      {big && (
        <div className="qty" role="group" aria-label="Số lượng">
          <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Giảm"><Icon name="minus" /></button>
          <input value={qty} inputMode="numeric" aria-label="Số lượng"
            onChange={(e) => setQty(Math.min(99, Math.max(1, parseInt(e.target.value || '1', 10) || 1)))} />
          <button type="button" onClick={() => setQty(Math.min(99, qty + 1))} aria-label="Tăng"><Icon name="plus" /></button>
        </div>
      )}
      <button type="button" className="btn btn-primary btn-block" onClick={() => { add(id, qty); setDone(true) }}>
        {done ? <><Icon name="check" /> Đã thêm vào giỏ</> : <><Icon name="cart" /> Thêm vào giỏ</>}
      </button>
    </div>
  )
}

/** Nút nhỏ "+ Thêm" trong danh sách gợi ý (trang mạch, giỏ hàng). */
export function AddMini({ id, digital, disabled, label = 'Thêm' }: { id: number; digital?: boolean; disabled?: boolean; label?: string }) {
  const { add, items } = useCart()
  const inCart = items.some((i) => i.id === id)
  const [flash, setFlash] = useState(false)
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(false), 1800); return () => clearTimeout(t) } }, [flash])
  if (disabled) return <span className="add-mini off">Tạm hết</span>
  if (inCart && (digital || !flash)) return <Link className="add-mini in" href="/gio-hang" aria-label="Đã trong giỏ — xem giỏ"><Icon name="check" /> Trong giỏ</Link>
  return (
    <button type="button" className={`add-mini${flash ? ' in' : ''}`} onClick={() => { add(id, 1); setFlash(true) }} aria-label={`${label} vào giỏ`}>
      <Icon name={flash ? 'check' : 'plus'} /> {flash ? 'Đã thêm' : label}
    </button>
  )
}
