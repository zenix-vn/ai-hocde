'use client'

/*
 * Các mảnh giao diện chỉ dùng trên điện thoại (≤ 760px — CSS ở app/mobile.css). Trên máy tính đều bị ẩn,
 * nên giao diện desktop giữ nguyên.
 *   MobileTabBar — thanh điều hướng dưới đáy (ẩn khi trang có thanh mua / thanh đặt hàng riêng)
 *   CartToast    — báo "Đã thêm vào giỏ" sau mỗi lần thêm
 *   ExpandMobile — thu gọn mô tả dài, nút "Xem thêm"
 *   AutoSubmit   — ô lọc ở cửa hàng tự lọc khi đổi lựa chọn (không cần bấm "Lọc")
 */

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { CART_ADDED, useCart } from './Cart'
import { Icon } from './Icon'

export const MOBILE_MQ = '(max-width: 760px)'
export const isMobile = () => typeof window !== 'undefined' && window.matchMedia(MOBILE_MQ).matches

export function MobileTabBar({ shopOn }: { shopOn: boolean }) {
  const path = usePathname() || '/'
  const { count } = useCart()
  const [bump, setBump] = useState(false)
  useEffect(() => {
    const on = () => { setBump(true); setTimeout(() => setBump(false), 600) }
    window.addEventListener(CART_ADDED, on)
    return () => window.removeEventListener(CART_ADDED, on)
  }, [])
  const on = (re: RegExp) => re.test(path)
  const tabs = [
    { href: '/', icon: 'home', label: 'Trang chủ', active: path === '/' },
    shopOn && { href: '/cua-hang', icon: 'box', label: 'Cửa hàng', active: on(/^\/(cua-hang|san-pham)/) },
    { href: '/firmware', icon: 'bolt', label: 'Firmware', active: on(/^\/(firmware|mach|huong-dan)/) },
    shopOn && { href: '/gio-hang', icon: 'cart', label: 'Giỏ hàng', active: on(/^\/(gio-hang|thanh-toan)/), badge: count },
    { href: '/tai-khoan', icon: 'user', label: 'Tài khoản', active: on(/^\/(tai-khoan|don-hang|tra-cuu-don-hang)/) },
  ].filter(Boolean) as { href: string; icon: string; label: string; active: boolean; badge?: number }[]
  return (
    <nav className="mtab" aria-label="Điều hướng nhanh">
      {tabs.map((t) => (
        <Link key={t.href} href={t.href} prefetch={t.href === '/cua-hang' ? undefined : false} className={t.active ? 'on' : undefined} aria-current={t.active ? 'page' : undefined}>
          <span className={`mtab-ico${t.badge && bump ? ' bump' : ''}`}>
            <Icon name={t.icon} />
            {!!t.badge && <b className="mtab-badge" aria-label={`${t.badge} sản phẩm`}>{t.badge > 99 ? '99+' : t.badge}</b>}
          </span>
          <span className="mtab-l">{t.label}</span>
        </Link>
      ))}
    </nav>
  )
}

export function CartToast() {
  const [n, setN] = useState(0) // đổi khoá → chạy lại hiệu ứng
  const [show, setShow] = useState(false)
  const path = usePathname()
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const on = (e: Event) => {
      // "Mua ngay" chuyển thẳng sang thanh toán: không cần báo.
      if ((e as CustomEvent<{ quiet?: boolean }>).detail?.quiet) return
      setN((x) => x + 1); setShow(true)
      clearTimeout(t); t = setTimeout(() => setShow(false), 2600)
    }
    window.addEventListener(CART_ADDED, on)
    return () => { window.removeEventListener(CART_ADDED, on); clearTimeout(t) }
  }, [])
  useEffect(() => setShow(false), [path])
  if (!show) return null
  return (
    <div key={n} className="mtoast" role="status">
      <Icon name="check-circle" /><span>Đã thêm vào giỏ hàng</span>
      <Link href="/gio-hang">Xem giỏ <Icon name="arrow-right" /></Link>
    </div>
  )
}

/** Trên điện thoại: nội dung cao quá `max` px thì thu lại, có nút "Xem thêm". Máy tính: hiện đủ như cũ. */
export function ExpandMobile({ children, max = 560, label = 'Xem thêm mô tả' }: { children: ReactNode; max?: number; label?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  const [long, setLong] = useState(false)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const check = () => setLong(isMobile() && el.scrollHeight > max + 120)
    check()
    const ro = new ResizeObserver(check)
    ro.observe(el)
    return () => ro.disconnect()
  }, [max])
  const folded = long && !open
  return (
    <div className={`mx${folded ? ' folded' : ''}`}>
      <div ref={ref} className="mx-in" style={folded ? { maxHeight: max } : undefined}>{children}</div>
      {long && (
        <button type="button" className="btn btn-ghost btn-block mx-btn" aria-expanded={open}
          onClick={() => { if (open) ref.current?.scrollIntoView({ block: 'start' }); setOpen(!open) }}>
          {open ? 'Thu gọn' : label} <Icon name="chevron-down" />
        </button>
      )}
    </div>
  )
}

/** Đặt trong một <form>: trên điện thoại, đổi ô chọn là lọc luôn (nút "Lọc" ẩn bằng CSS). */
export function AutoSubmit() {
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const form = ref.current?.closest('form')
    if (!form) return
    form.classList.add('js-auto')
    const on = (e: Event) => { if ((e.target as Element).tagName === 'SELECT' && isMobile()) form.requestSubmit() }
    form.addEventListener('change', on)
    return () => form.removeEventListener('change', on)
  }, [])
  return <span ref={ref} hidden />
}
