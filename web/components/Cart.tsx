'use client'

import Link from 'next/link'
import { Icon } from './Icon'
import { useAddons } from './addonCtx'
import { useSeller } from './SellerContext'
import { track } from '@/lib/ga'
import { useRouter } from 'next/navigation'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartItem { id: number; qty: number; v?: number }
const KEY = 'aihd_cart_v1'
const COUPON_KEY = 'aihd_coupon_v1'
const GIFT_KEY = 'aihd_gift_v1'
/** Phát ra (window) mỗi lần thêm hàng vào giỏ — báo nhanh + rung biểu tượng giỏ trên điện thoại (Mobile.tsx). */
export const CART_ADDED = 'aihd-cart-added'
const added = (n: number) => { try { window.dispatchEvent(new CustomEvent(CART_ADDED, { detail: { n } })) } catch { /* bỏ */ } }
/** Lượt quà đã mở (bốc ở server). Token gửi kèm giỏ/thanh toán; thông tin còn lại để hiển thị. */
export interface GiftClaim {
  token: string; name: string; kind: 'item' | 'percent' | 'fixed' | 'ship'; desc: string; description: string; image: string
  min_subtotal: number; expires_at: string; status: 'open' | 'used' | 'void' | 'expired'
}
const cleanGift = (raw: unknown): GiftClaim | null => {
  const g = raw as GiftClaim | null
  return g && typeof g.token === 'string' && /^[A-Za-z0-9]{10,64}$/.test(g.token) && typeof g.name === 'string' ? g : null
}
/** Khoá một dòng giỏ: cùng sản phẩm nhưng khác phân loại là hai dòng. */
export const lineKey = (id: number, v?: number) => `${id}:${v || 0}`
const same = (i: CartItem, id: number, v?: number) => i.id === id && (i.v || 0) === (v || 0)

interface Ctx {
  items: CartItem[]
  count: number
  ready: boolean
  /** Mã giảm giá khách đã nhập (giữ qua giỏ → thanh toán). Server luôn kiểm tra lại. */
  coupon: string
  setCoupon: (code: string) => void
  /** Quà ngẫu nhiên đang giữ (null = chưa có / đã dùng). */
  gift: GiftClaim | null
  setGift: (g: GiftClaim | null) => void
  add: (id: number, qty?: number, v?: number) => void
  /** Thêm nhiều món một lần (gói mua kèm). Món số chỉ 1 bản. */
  addMany: (list: { id: number; qty?: number; digital?: boolean; v?: number }[]) => void
  setQty: (id: number, qty: number, v?: number) => void
  remove: (id: number, v?: number) => void
  clear: () => void
}
const CartCtx = createContext<Ctx | null>(null)

const clean = (raw: unknown): CartItem[] => Array.isArray(raw)
  ? raw.filter((x) => Number.isInteger(x?.id) && x.qty > 0).slice(0, 50).map((x) => (Number(x.v) > 0 ? { id: x.id, qty: x.qty, v: Number(x.v) } : { id: x.id, qty: x.qty }))
  : []

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([])
  const [coupon, setCouponState] = useState('')
  const [gift, setGiftState] = useState<GiftClaim | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try { setItems(clean(JSON.parse(localStorage.getItem(KEY) ?? '[]'))) } catch { /* giỏ hỏng → bỏ */ }
    setCouponState(localStorage.getItem(COUPON_KEY) ?? '')
    try { setGiftState(cleanGift(JSON.parse(localStorage.getItem(GIFT_KEY) ?? 'null'))) } catch { /* bỏ */ }
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) try { setItems(clean(JSON.parse(e.newValue ?? '[]'))) } catch { /* bỏ */ }
      if (e.key === COUPON_KEY) setCouponState(e.newValue ?? '')
      if (e.key === GIFT_KEY) try { setGiftState(cleanGift(JSON.parse(e.newValue ?? 'null'))) } catch { /* bỏ */ }
    }
    window.addEventListener('storage', onStorage) // đồng bộ nhiều tab
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const commit = useCallback((next: CartItem[]) => {
    setItems(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  }, [])
  const setCoupon = useCallback((code: string) => {
    const c = code.trim().toUpperCase().slice(0, 30)
    setCouponState(c)
    if (c) localStorage.setItem(COUPON_KEY, c); else localStorage.removeItem(COUPON_KEY)
  }, [])

  const setGift = useCallback((g: GiftClaim | null) => {
    setGiftState(g)
    if (g) localStorage.setItem(GIFT_KEY, JSON.stringify(g)); else localStorage.removeItem(GIFT_KEY)
  }, [])

  const value = useMemo<Ctx>(() => {
    const put = (list: CartItem[], id: number, qty: number, v?: number, digital?: boolean) => {
      const cur = list.find((i) => same(i, id, v))
      const q = (n: number) => (digital ? 1 : Math.min(99, n))
      const row: CartItem = v ? { id, qty: q(qty), v } : { id, qty: q(qty) }
      return cur ? list.map((i) => (same(i, id, v) ? { ...row, qty: q(i.qty + qty) } : i)) : [...list, row]
    }
    return {
      items, ready, coupon, setCoupon, gift, setGift,
      count: items.reduce((n, i) => n + i.qty, 0),
      add: (id, qty = 1, v) => {
        track('add_to_cart', { currency: 'VND', items: [{ item_id: String(id), quantity: qty, item_variant: v ? String(v) : undefined }] })
        commit(put(items, id, qty, v))
        added(qty)
      },
      addMany: (list) => {
        track('add_to_cart', { currency: 'VND', items: list.map((l) => ({ item_id: String(l.id), quantity: l.qty ?? 1, item_variant: l.v ? String(l.v) : undefined })) })
        let next = items
        for (const { id, qty = 1, digital, v } of list) next = put(next, id, qty, v, digital)
        commit(next)
        added(list.length)
      },
      setQty: (id, qty, v) => commit(qty < 1 ? items.filter((i) => !same(i, id, v)) : items.map((i) => (same(i, id, v) ? { ...i, qty: Math.min(99, qty) } : i))),
      remove: (id, v) => commit(items.filter((i) => !same(i, id, v))),
      clear: () => { commit([]); setCoupon('') },
    }
  }, [items, ready, coupon, setCoupon, gift, setGift, commit])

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

/**
 * `v`: phân loại đang chọn. `pick`: sản phẩm có phân loại — chưa chọn (v rỗng) thì nút báo “Chọn phân loại”,
 * ở thẻ sản phẩm (không có bộ chọn) thì dẫn tới trang chi tiết. `pre`: hàng đặt trước, nút mua ghi “Đặt trước”.
 * `barExtra`: ô phụ (vd. Shopee) cạnh “Tư vấn” ở thanh mua dưới đáy khi còn hàng; `outBar`: thay cả thanh khi hết hàng.
 */
export function AddToCart({ id, disabled, big, digital, free, v, pick, href, bar, outBar, barExtra, pre }: { id: number; pre?: boolean; disabled?: boolean; big?: boolean; digital?: boolean; free?: boolean; v?: number; pick?: boolean; href?: string; bar?: boolean; outBar?: ReactNode; barExtra?: ReactNode }) {
  const { add, addMany, items, setQty: setCartQty } = useCart()
  const addons = useAddons()
  const router = useRouter()
  const [qty, setQty] = useState(1)
  const [done, setDone] = useState(false)
  const [tipOn, setTipOn] = useState(false)
  useEffect(() => { if (done) { const t = setTimeout(() => setDone(false), 2200); return () => clearTimeout(t) } }, [done])
  useEffect(() => { if (tipOn) { const t = setTimeout(() => setTipOn(false), 2400); return () => clearTimeout(t) } }, [tipOn])
  useEffect(() => setDone(false), [v])
  if (pick && href) return <Link className={`btn btn-ghost btn-block${disabled ? ' is-out' : ''}`} href={href} aria-label={disabled ? 'Hết hàng' : 'Chọn phân loại'}>{!disabled && <Icon name="cart" className="m-only" />}{disabled ? 'Hết hàng' : 'Chọn phân loại'}</Link>
  if (disabled) return <>
    <button className="btn btn-ghost btn-block is-out" disabled>Hết hàng</button>
    {bar && <BuyBar>{outBar ?? <button type="button" className="btn btn-ghost mbuy-main" disabled>Tạm hết hàng</button>}</BuyBar>}
  </>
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
        {bar && <BuyBar>
          {!free && inCart
            ? <Link className="btn btn-primary mbuy-main" href="/gio-hang"><Icon name="check" /> Đã trong giỏ · Xem giỏ</Link>
            : <button type="button" className="btn btn-primary mbuy-main"
              onClick={() => { if (!inCart) add(id, 1); else setCartQty(id, 1); if (free) router.push('/thanh-toan'); else setDone(true) }}>
              {free ? <><Icon name="download" /> Nhận miễn phí</> : <><Icon name="cart" /> Thêm vào giỏ</>}
            </button>}
        </BuyBar>}
      </div>
    )
  }
  const blocked = (pick && !v) || !!addons?.pending
  // Thêm sản phẩm (kèm các món đang tick ở khối "Mua kèm", mỗi món 1 cái).
  const put = () => {
    if (addons?.picked.length) { addMany([{ id, qty, v }, ...addons.picked]); addons.clear() } else add(id, qty, v)
  }
  const n = (addons?.picked.length ?? 0) + 1
  // Thanh mua dưới đáy (điện thoại): chưa chọn phân loại thì bấm vào sẽ cuộn tới chỗ chọn thay vì bị khoá.
  const nudge = () => {
    const el = document.querySelector<HTMLElement>(addons?.pending ? '.addons .ad-var.need, .addons' : '.vpick')
    setTipOn(true)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.remove('nudge'); void el.offsetWidth; el.classList.add('nudge')
    setTimeout(() => el.classList.remove('nudge'), 1600)
  }
  const tip = pick && !v ? 'Chọn phân loại trước nhé' : addons?.pending ? 'Chọn phân loại cho món mua kèm' : ''
  return (
    <div className={`add-row${big ? ' buy' : ''}`}>
      {big && (
        <div className="qty" role="group" aria-label="Số lượng">
          <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="Giảm"><Icon name="minus" /></button>
          <input value={qty} inputMode="numeric" aria-label="Số lượng"
            onChange={(e) => setQty(Math.min(99, Math.max(1, parseInt(e.target.value || '1', 10) || 1)))} />
          <button type="button" onClick={() => setQty(Math.min(99, qty + 1))} aria-label="Tăng"><Icon name="plus" /></button>
        </div>
      )}
      <button type="button" className={`btn ${big ? 'btn-ghost btn-add' : 'btn-primary'} btn-block`} disabled={blocked} onClick={() => { put(); setDone(true) }}>
        {pick && !v ? 'Chọn phân loại' : addons?.pending ? 'Chọn phân loại cho món mua kèm' : done ? <><Icon name="check" /> Đã thêm vào giỏ</> : <><Icon name="cart" /> {n > 1 ? `Thêm ${n} món vào giỏ` : 'Thêm vào giỏ'}</>}
      </button>
      {/* Mua ngay: thêm vào giỏ rồi chuyển thẳng tới trang thanh toán. */}
      {big && <button type="button" className="btn btn-primary btn-block btn-buy" disabled={blocked} onClick={() => { put(); router.push('/thanh-toan') }}>{pre ? 'Đặt trước' : 'Mua ngay'}</button>}
      {bar && <BuyBar tip={blocked && tipOn ? tip : ''}>
        {barExtra}
        <button type="button" className={`btn mbuy-add${done ? ' done' : ''}`} onClick={() => { if (blocked) nudge(); else { put(); setDone(true) } }}>
          <Icon name={done ? 'check' : 'cart'} /><span>{done ? 'Đã thêm' : n > 1 ? `Thêm ${n} món` : 'Thêm vào giỏ'}</span>
        </button>
        <button type="button" className="btn btn-primary mbuy-buy" onClick={() => { if (blocked) nudge(); else { put(); router.push('/thanh-toan') } }}>{pre ? 'Đặt trước' : 'Mua ngay'}</button>
      </BuyBar>}
    </div>
  )
}

/** Nút nhỏ "+ Thêm" trong danh sách gợi ý (trang mạch, giỏ hàng). `aff`: hàng affiliate, chỉ dẫn tới trang sản phẩm. */
export function AddMini({ id, digital, disabled, label = 'Thêm', variants, href, v, need, aff }: { id: number; digital?: boolean; disabled?: boolean; label?: string; variants?: number; href?: string; v?: number; need?: boolean; aff?: boolean }) {
  const { add, items } = useCart()
  const inCart = items.some((i) => i.id === id && (i.v || 0) === (v || 0))
  const [flash, setFlash] = useState(false)
  useEffect(() => { if (flash) { const t = setTimeout(() => setFlash(false), 1800); return () => clearTimeout(t) } }, [flash])
  if (aff && href) return <Link className="add-mini" href={href} aria-label="Xem sản phẩm bán trên Shopee">Shopee</Link>
  if (disabled) return <span className="add-mini off">Tạm hết</span>
  if (variants && href) return <Link className="add-mini" href={href} aria-label="Chọn phân loại">Chọn loại</Link>
  if (need) return <span className="add-mini off" title="Chọn phân loại trước">Chọn loại</span>
  if (inCart && (digital || !flash)) return <Link className="add-mini in" href="/gio-hang" aria-label="Đã trong giỏ — xem giỏ"><Icon name="check" /> Trong giỏ</Link>
  return (
    <button type="button" className={`add-mini${flash ? ' in' : ''}`} onClick={() => { add(id, 1, v); setFlash(true) }} aria-label={`${label} vào giỏ`}>
      <Icon name={flash ? 'check' : 'plus'} /> {flash ? 'Đã thêm' : label}
    </button>
  )
}

/**
 * Thanh mua cố định dưới đáy màn hình — chỉ hiện trên điện thoại (app/mobile.css), thay cho thanh điều hướng.
 * Nút bên trái: mở trợ lý chat nếu đang bật, không thì Zalo / gọi người bán.
 */
export function BuyBar({ children, tip }: { children: ReactNode; tip?: string }) {
  const seller = useSeller()
  const contact = seller?.zalo || (seller?.tel ? `tel:${seller.tel}` : '')
  const talk = () => {
    if (document.querySelector('.cb-fab')) window.dispatchEvent(new CustomEvent('aihd-chat', { detail: {} }))
    else if (contact) window.open(contact, contact.startsWith('tel:') ? '_self' : '_blank', 'noopener')
  }
  return (
    <div className="mbuy" role="region" aria-label="Mua hàng">
      {tip && <p className="mbuy-tip" role="status">{tip}</p>}
      <button type="button" className="mbuy-talk" onClick={talk} aria-label="Hỏi tư vấn"><Icon name="chat" /><span>Tư vấn</span></button>
      {children}
    </div>
  )
}
