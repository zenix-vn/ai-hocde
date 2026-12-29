'use client'

import { useEffect, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

/*
 * Chuyển trang nhanh hơn, dùng chung cho mọi link trong trang khách:
 *   · rê chuột (dừng ~70 ms), chạm hoặc focus vào link → tải trước trang đó, kể cả link đặt prefetch={false}
 *   · bấm mà trang chưa sẵn sàng → hiện thanh chạy ở mép trên, để khách biết là đã nhận cú bấm
 */
const PAGES = /^\/(san-pham|cua-hang|firmware|mach|huong-dan|kien-thuc|chu-de|linh-kien|tu-build|hoc-lap-trinh|trang)(\/|$)/
const DWELL = 70
const SHOW_AFTER = 120 // trang đã tải trước hiện ngay, không cần nháy thanh
const GIVE_UP = 20_000

/** Link nội bộ sẽ mở ngay trong tab này và khác trang đang xem; không phải thì null. */
function target(e: Event): URL | null {
  const a = (e.target as Element | null)?.closest?.('a')
  if (!a?.href || a.hasAttribute('download') || (a.target && a.target !== '_self')) return null
  const u = new URL(a.href)
  return u.origin === location.origin && u.pathname + u.search !== location.pathname + location.search && PAGES.test(u.pathname) ? u : null
}

export default function NavProgress() {
  const router = useRouter()
  const at = `${usePathname()}?${useSearchParams()}`
  const [from, setFrom] = useState<string | null>(null) // trang đang đứng lúc bấm; đổi trang thì thanh tự tắt
  const busy = from === at

  useEffect(() => {
    let timer = 0
    const warm = (e: Event) => { const u = target(e); if (u) router.prefetch(u.pathname + u.search) }
    const over = (e: PointerEvent) => {
      clearTimeout(timer)
      if (e.pointerType === 'mouse' && target(e)) timer = window.setTimeout(() => warm(e), DWELL)
    }
    document.addEventListener('pointerover', over, { passive: true })
    document.addEventListener('touchstart', warm, { passive: true })
    document.addEventListener('focusin', warm)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('pointerover', over)
      document.removeEventListener('touchstart', warm)
      document.removeEventListener('focusin', warm)
    }
  }, [router])

  useEffect(() => {
    let show = 0
    const click = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !target(e)) return
      clearTimeout(show)
      show = window.setTimeout(() => setFrom(at), SHOW_AFTER)
    }
    document.addEventListener('click', click, true)
    return () => { clearTimeout(show); document.removeEventListener('click', click, true) }
  }, [at])

  useEffect(() => {
    if (from === null) return
    if (!busy) { setFrom(null); return }
    const t = setTimeout(() => setFrom(null), GIVE_UP)
    return () => clearTimeout(t)
  }, [from, busy])

  return busy ? <div className="nav-prog" role="progressbar" aria-label="Đang mở trang" /> : null
}
