'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { ev, flush } from '@/lib/ev'
import { FW_EVENT, type FwEvent } from './Nudge'

/*
 * Theo dõi chung cho phần site khách: lượt xem trang (mỗi lần đổi trang), bấm vào phần tử có data-ev
 * (VD nút nạp firmware, link tải file, "thêm cả bộ vào giỏ").
 * Kết quả nạp (flash_ok / flash_err) do components/Flasher.tsx gửi.
 *   <a data-ev="download" data-ev-t="firmware" data-ev-id="12" data-ev-l="bin">
 */
const tellFw = (d: FwEvent) => window.dispatchEvent(new CustomEvent<FwEvent>(FW_EVENT, { detail: d }))

export default function EvTracker() {
  const path = usePathname()
  const sp = useSearchParams()
  const qs = sp.toString()

  useEffect(() => {
    ev('pv', { p: path + (qs ? `?${qs}` : ''), r: document.referrer || undefined })
  }, [path, qs])

  // Thời gian đọc thật: chỉ đếm khi tab đang hiện và khách còn thao tác trong 60 giây gần nhất.
  // Ẩn tab hoặc đổi trang thì gửi phần vừa đếm; server cộng dồn.
  useEffect(() => {
    const p = path + (qs ? `?${qs}` : '')
    let sec = 0, deep = 0, act = Date.now()
    const touch = () => { act = Date.now() }
    const scroll = () => {
      touch()
      const h = document.documentElement.scrollHeight - innerHeight
      deep = Math.max(deep, h > 0 ? Math.min(100, Math.round((scrollY / h) * 100)) : 100)
    }
    const t = setInterval(() => { if (document.visibilityState === 'visible' && Date.now() - act < 60000) sec++ }, 1000)
    const send = () => { if (sec >= 3) { ev('read', { p, n: sec, l: String(deep) }); sec = 0 } }
    const hide = () => { if (document.visibilityState === 'hidden') { send(); flush() } }
    const bye = () => { send(); flush() }
    addEventListener('scroll', scroll, { passive: true })
    addEventListener('pointerdown', touch)
    addEventListener('keydown', touch)
    addEventListener('pagehide', bye)
    document.addEventListener('visibilitychange', hide)
    return () => {
      clearInterval(t); send()
      removeEventListener('scroll', scroll); removeEventListener('pointerdown', touch); removeEventListener('keydown', touch)
      removeEventListener('pagehide', bye); document.removeEventListener('visibilitychange', hide)
    }
  }, [path, qs])

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('[data-ev]') as HTMLElement | null
      if (!el) return
      const k = el.dataset.ev ?? ''
      const t = el.dataset.evT || undefined
      const id = Number(el.dataset.evId) || undefined
      ev(k, { t, id, l: el.dataset.evL || undefined })
      if (k === 'download' && t === 'firmware') tellFw({ s: 'download', id })
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [])
  return null
}

/** Ghi một sự kiện khi phần tử hiện ra (VD từ khoá tìm kiếm + số kết quả ở trang /tim-kiem). */
export function EvOnce({ k, l, n }: { k: string; l?: string; n?: number }) {
  useEffect(() => { ev(k, { l, n }) }, [k, l, n])
  return null
}
