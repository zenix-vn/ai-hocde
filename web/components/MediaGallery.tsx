'use client'

import { useRef, useState, type ReactNode } from 'react'
import { thumbOf } from '@/lib/img'
import { ytThumb, type Media } from '@/lib/video'
import { YouTube } from './Client'
import { Icon } from './Icon'
import { openLightbox } from './Lightbox'

/**
 * Khung ảnh/video: ô lớn + dải ảnh nhỏ. Video YouTube hiện ảnh bìa, bấm mới tải trình phát.
 * Dùng cho trang sản phẩm (ProductGallery điều khiển `cur` theo phân loại) và firmware ở trang mạch.
 * `image(u)`: cách vẽ một ảnh ở ô lớn (mặc định <img class="pimg lg">).
 */
export function MediaGallery({ items, alt, cur, onPick, image }: {
  items: Media[]; alt: string; cur?: string; onPick?: (m: Media) => void; image?: (u: string) => ReactNode
}) {
  const [own, setOwn] = useState(items[0]?.u ?? '')
  const at = cur ?? own
  const m = items.find((x) => x.u === at) ?? items[0]
  if (!m) return null
  const pick = (x: Media) => { setOwn(x.u); onPick?.(x) }
  const nImg = items.filter((x) => x.k === 'img').length
  // Vuốt ngang trên ô ảnh lớn để xem mục trước / sau (điện thoại).
  const touch = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const idx = Math.max(0, items.indexOf(m))
  const go = (d: number) => pick(items[(idx + d + items.length) % items.length])
  return (
    <div className="pgal">
      {m.k === 'yt'
        ? <div className="pgal-main pgal-video"><YouTube key={m.id} id={m.id} title={alt} /></div>
        : (
          <a href={m.u} target="_blank" rel="noopener" className="pgal-main" aria-label="Xem ảnh lớn"
            onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, moved: false } }}
            onTouchEnd={(e) => {
              const s = touch.current, t = e.changedTouches[0]
              if (!s || items.length < 2) return
              const dx = t.clientX - s.x, dy = t.clientY - s.y
              if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { s.moved = true; go(dx < 0 ? 1 : -1) }
            }}
            onClick={(e) => {
              if (touch.current?.moved) { e.preventDefault(); touch.current = null; return }
              if (e.ctrlKey || e.metaKey || e.shiftKey) return // mở tab mới như link thường
              e.preventDefault()
              const imgs = items.filter((x) => x.k === 'img')
              openLightbox(imgs.map((x, i) => ({ src: x.u, alt: imgs.length > 1 ? `${alt} — ảnh ${i + 1}` : alt })), Math.max(0, imgs.indexOf(m)))
            }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {image ? image(m.u) : <img className="pimg lg" src={m.u} alt={alt} />}
            {items.length > 1 && <span className="pgal-count m-only" aria-hidden="true">{idx + 1}/{items.length}</span>}
          </a>
        )}
      {items.length > 1 && (
        <div className="pgal-thumbs" role="list">
          {items.map((x, i) => {
            const n = items.slice(0, i + 1).filter((y) => y.k === x.k).length
            const label = x.k === 'yt' ? `Xem video ${n}` : `Xem ảnh ${n}${nImg > 1 ? `/${nImg}` : ''}`
            return (
              <button key={x.u} type="button" role="listitem" className={`${x.u === m.u ? 'on' : ''}${x.k === 'yt' ? ' is-video' : ''}`} aria-label={label} aria-pressed={x.u === m.u} onClick={() => pick(x)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={x.k === 'yt' ? ytThumb(x.id, false) : thumbOf(x.u)} alt={`${alt} — ${x.k === 'yt' ? 'video' : 'ảnh'} ${n}`} loading="lazy" />
                {x.k === 'yt' && <span className="pgal-play" aria-hidden="true"><Icon name="play" /></span>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
