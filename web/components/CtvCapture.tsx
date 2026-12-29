'use client'

import { useEffect } from 'react'
import { useSearchParams } from 'next/navigation'

/** Khách mở link giới thiệu ?ctv=<mã> → server giữ mã trong cookie để tính đơn cho cộng tác viên (server/ctv.go). */
export default function CtvCapture() {
  const code = useSearchParams().get('ctv')
  useEffect(() => {
    if (!code || !/^[a-z0-9]{3,24}$/i.test(code)) return
    fetch('/api/ctv/hit', { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'aihd' }, body: JSON.stringify({ code }) }).catch(() => {})
  }, [code])
  return null
}
