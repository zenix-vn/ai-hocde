'use client'

import { useEffect } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { ev, flush } from '@/lib/ev'
import { FW_EVENT, type FwEvent } from './Nudge'

/*
 * Theo dõi chung cho phần site khách: lượt xem trang (mỗi lần đổi trang), bấm vào phần tử có data-ev
 * (VD nút nạp firmware, link tải file, "thêm cả bộ vào giỏ") và kết quả nạp của esp-web-tools.
 *   <a data-ev="download" data-ev-t="firmware" data-ev-id="12" data-ev-l="bin">
 */
let lastFlash: { t: string; id: number } | null = null

const tellFw = (d: FwEvent) => window.dispatchEvent(new CustomEvent<FwEvent>(FW_EVENT, { detail: d }))

type FlashDialog = HTMLElement & { _installState?: { state?: string; message?: string } }

/**
 * Theo dõi một hộp thoại nạp. esp-web-tools (bản tự host 10.5.2) không phát sự kiện tiến trình ra ngoài, chỉ giữ ở
 * thuộc tính _installState → đọc định kỳ tới khi hộp thoại đóng. Nâng cấp thư viện thì kiểm tra lại tên thuộc tính này.
 */
function watchFlash(dlg: FlashDialog) {
  const target = lastFlash
  lastFlash = null
  let last = '' // kết quả của lượt nạp gần nhất trong hộp thoại
  const t = setInterval(() => {
    const st = dlg._installState
    const s = st?.state ?? ''
    if (s === 'finished' && last !== 'ok') { last = 'ok'; ev('flash_ok', { ...target }) }
    else if (s === 'error' && last !== 'err') { last = 'err'; ev('flash_err', { ...target, l: String(st?.message ?? '').slice(0, 100) }) }
    else if (s && s !== 'finished' && s !== 'error') last = '' // nạp lại
    if (!dlg.isConnected) {
      clearInterval(t)
      if (last) tellFw({ s: last as 'ok' | 'err', id: target?.id })
    }
  }, 250)
}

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
      if (k === 'flash' && t && id) lastFlash = { t, id }
      ev(k, { t, id, l: el.dataset.evL || undefined })
      if (k === 'download' && t === 'firmware') tellFw({ s: 'download', id })
    }
    document.addEventListener('click', onClick, true)
    // hộp thoại nạp được gắn thẳng vào <body>
    const mo = new MutationObserver((ms) => {
      for (const m of ms) for (const el of m.addedNodes) if ((el as Element).localName === 'ewt-install-dialog') watchFlash(el as FlashDialog)
    })
    mo.observe(document.body, { childList: true })
    return () => { document.removeEventListener('click', onClick, true); mo.disconnect() }
  }, [])
  return null
}

/** Ghi một sự kiện khi phần tử hiện ra (VD từ khoá tìm kiếm + số kết quả ở trang /tim-kiem). */
export function EvOnce({ k, l, n }: { k: string; l?: string; n?: number }) {
  useEffect(() => { ev(k, { l, n }) }, [k, l, n])
  return null
}
