'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { ctvInPath, ctvPath } from '@/lib/ctv-link'
import { getMe } from '@/lib/nudge'

let own = '' // mã của chính người đang xem (nếu là CTV)

/** Khách mở link giới thiệu (…-i.<mã>.<id> hoặc ?ctv=<mã>) → server giữ mã trong cookie để tính đơn cho cộng tác viên (server/ctv.go). */
export default function CtvCapture() {
  const q = useSearchParams().get('ctv')
  const code = ctvInPath(usePathname() || '') || q
  useEffect(() => {
    if (!code || code === own || !/^[a-z0-9]{3,24}$/i.test(code)) return
    fetch('/api/ctv/hit', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'aihd' }, body: JSON.stringify({ code }) }).catch(() => {})
  }, [code])
  return null
}

/** Cộng tác viên đang đăng nhập mở trang sản phẩm: đổi thanh địa chỉ thành link có mã của họ, chép ra là chia sẻ được ngay. */
export function CtvUrl({ id, slug }: { id: number; slug: string }) {
  useEffect(() => {
    let live = true
    getMe().then((m) => {
      const code = m.user?.ctv_code
      if (!live || !code || !location.pathname.startsWith('/san-pham/')) return
      own = code
      const u = new URL(location.href)
      u.pathname = ctvPath(slug, id, code)
      u.searchParams.delete('ctv')
      if (u.href !== location.href) window.history.replaceState(null, '', u.pathname + u.search + u.hash)
    })
    return () => { live = false }
  }, [id, slug])
  return null
}
