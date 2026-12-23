'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { ev } from '@/lib/ev'

/*
 * Theo dõi chung cho phần site khách: lượt xem trang (mỗi lần đổi trang), bấm vào phần tử có data-ev
 * (VD nút nạp firmware, link tải file, "thêm cả bộ vào giỏ") và kết quả nạp của esp-web-tools.
 *   <a data-ev="download" data-ev-t="firmware" data-ev-id="12" data-ev-l="bin">
 */
let lastFlash: { t: string; id: number } | null = null

export default function EvTracker() {
  const path = usePathname()
  const sp = useSearchParams()
  const qs = sp.toString()

  useEffect(() => {
    ev('pv', { p: path + (qs ? `?${qs}` : ''), r: document.referrer || undefined })
  }, [path, qs])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-ev]') as HTMLElement | null
      if (!el) return
      const k = el.dataset.ev ?? ''
      const t = el.dataset.evT || undefined
      const id = Number(el.dataset.evId) || undefined
      if (k === 'flash' && t && id) lastFlash = { t, id }
      ev(k, { t, id, l: el.dataset.evL || undefined })
    }
    // esp-web-tools phát "state-changed" trên hộp thoại nạp (không nổi bọt) → bắt ở pha capture
    const onState = (e: Event) => {
      const s = (e as CustomEvent<{ state?: string; message?: string }>).detail?.state
      if (!lastFlash || (s !== 'finished' && s !== 'error')) return
      ev(s === 'finished' ? 'flash_ok' : 'flash_err', { ...lastFlash, l: s === 'error' ? String((e as CustomEvent<{ message?: string }>).detail?.message ?? '').slice(0, 100) : undefined })
      if (s === 'finished') lastFlash = null
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('state-changed', onState, true)
    return () => { document.removeEventListener('click', onClick, true); document.removeEventListener('state-changed', onState, true) }
  }, [])
  return null
}

/** Ghi một sự kiện khi phần tử hiện ra (VD từ khoá tìm kiếm + số kết quả ở trang /tim-kiem). */
export function EvOnce({ k, l, n }: { k: string; l?: string; n?: number }) {
  useEffect(() => { ev(k, { l, n }) }, [k, l, n])
  return null
}
