'use client'

import { useEffect } from 'react'

/**
 * Khung video trong nội dung HTML (lib/video.ts → ytLiteHtml): chỉ tải iframe YouTube khi khách bấm / nhấn Enter,
 * để trang bài viết nhẹ. Lượt bấm được EvTracker ghi là sự kiện "video" (data-ev trên khung).
 */
export default function YtLite() {
  useEffect(() => {
    const play = (el: HTMLElement) => {
      const id = el.dataset.yt ?? ''
      if (!/^[\w-]{11}$/.test(id) || el.querySelector('iframe')) return
      const f = document.createElement('iframe')
      f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`
      f.allow = 'autoplay; encrypted-media; picture-in-picture'
      f.allowFullscreen = true
      f.title = el.getAttribute('aria-label') ?? 'Video'
      el.replaceChildren(f)
      el.removeAttribute('role'); el.removeAttribute('tabindex')
    }
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest?.('.yt-lite') as HTMLElement | null
      if (el) play(el)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const el = (e.target as Element | null)?.closest?.('.yt-lite') as HTMLElement | null
      if (el) { e.preventDefault(); el.click() }
    }
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('click', onClick); document.removeEventListener('keydown', onKey) }
  }, [])
  return null
}
