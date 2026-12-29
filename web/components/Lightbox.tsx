'use client'

/*
 * Khung xem ảnh toàn màn hình, đặt một lần ở layout.
 *   openLightbox(list, i) — thư viện ảnh sản phẩm gọi (components/Variants.tsx)
 *   Ảnh trong nội dung (bài viết, mô tả, hướng dẫn…) bấm là mở, không cần sửa HTML của bài. Ảnh gắn link tới trang khác thì giữ nguyên link.
 * Dùng <dialog>: tự giữ tiêu điểm, Esc để đóng, nằm trên mọi lớp khác.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'

export interface Shot { src: string; alt: string }
type Req = { list: Shot[]; i: number }

const OPEN = 'aihd-lightbox'
export const openLightbox = (list: Shot[], i: number) => { window.dispatchEvent(new CustomEvent<Req>(OPEN, { detail: { list, i } })) }

// Cùng danh sách với con trỏ zoom-in ở app/lightbox.css.
const CONTENT = ['.prose', '.rte-view', '.cms'].map((c) => `main ${c} img`).join(',') + ',main .kb-part-img'
const IMG_URL = /\.(jpe?g|png|webp|gif|avif)([?#]|$)/i

/** Ảnh nội dung xem được: không phải icon nhỏ, không nằm trong nút hay link tới trang khác. */
function shotOf(img: HTMLImageElement): Shot | null {
  const a = img.closest('a')
  if (img.closest('button,label,summary') || (a && !IMG_URL.test(a.href))) return null
  if (img.complete && img.naturalWidth > 0 && img.naturalWidth < 100) return null
  return { src: a?.href || img.currentSrc || img.src, alt: img.alt }
}

export default function Lightbox() {
  const [req, setReq] = useState<Req | null>(null)
  const [zoom, setZoom] = useState(0) // bề rộng ảnh khi phóng to (px), 0 = vừa màn hình
  const [bad, setBad] = useState(false)
  const dlg = useRef<HTMLDialogElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const focal = useRef({ x: 0.5, y: 0.5, cx: 0, cy: 0 })
  const drag = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const swiped = useRef(false)

  const open = !!req
  const n = req?.list.length ?? 0

  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<Req>).detail
      if (d.list.length) { setZoom(0); setBad(false); setReq(d) }
    }
    const click = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
      const el = e.target as Element
      if (!(el instanceof HTMLImageElement) || !el.matches(CONTENT)) return
      const me = shotOf(el)
      if (!me) return
      e.preventDefault()
      const list: Shot[] = []
      for (const x of document.querySelectorAll<HTMLImageElement>(CONTENT)) {
        const s = shotOf(x)
        if (s && !list.some((y) => y.src === s.src)) list.push(s)
      }
      openLightbox(list, Math.max(0, list.findIndex((x) => x.src === me.src)))
    }
    window.addEventListener(OPEN, on)
    document.addEventListener('click', click)
    return () => { window.removeEventListener(OPEN, on); document.removeEventListener('click', click) }
  }, [])

  // Nút Quay lại trên điện thoại đóng khung xem thay vì rời trang.
  const close = useCallback(() => { if (history.state?.aihdShot) history.back(); else setReq(null) }, [])
  useEffect(() => {
    if (!open) return
    dlg.current?.showModal()
    if (!history.state?.aihdShot) history.pushState({ ...history.state, aihdShot: 1 }, '')
    const pop = () => setReq(null)
    window.addEventListener('popstate', pop)
    const old = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    return () => { window.removeEventListener('popstate', pop); document.documentElement.style.overflow = old }
  }, [open])

  const go = useCallback((d: number) => {
    setZoom(0); setBad(false)
    setReq((r) => r && { ...r, i: (r.i + d + r.list.length) % r.list.length })
  }, [])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => {
      if (n > 1 && e.key === 'ArrowLeft') { e.preventDefault(); go(-1) }
      else if (n > 1 && e.key === 'ArrowRight') { e.preventDefault(); go(1) }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [open, n, go])

  // Phóng to quanh đúng điểm vừa bấm.
  useEffect(() => {
    const p = pane.current, el = img.current
    if (!zoom || !p || !el) return
    const f = focal.current
    p.scrollTo(el.offsetLeft + el.offsetWidth * f.x - f.cx, el.offsetTop + el.offsetHeight * f.y - f.cy)
  }, [zoom])

  if (!req) return null
  const s = req.list[req.i]

  const toggle = (at?: { x: number; y: number }) => {
    const el = img.current, p = pane.current
    if (!el || !p) return
    if (zoom) { setZoom(0); return }
    const r = el.getBoundingClientRect(), q = p.getBoundingClientRect()
    const x = at?.x ?? r.left + r.width / 2, y = at?.y ?? r.top + r.height / 2
    focal.current = { x: (x - r.left) / r.width, y: (y - r.top) / r.height, cx: x - q.left, cy: y - q.top }
    setZoom(Math.round(Math.min(Math.max(el.naturalWidth, r.width * 2), r.width * 4)))
  }

  return (
    <dialog ref={dlg} className="lb" aria-label="Xem ảnh" onCancel={(e) => { e.preventDefault(); close() }}>
      <div ref={pane} className={`lb-pane${zoom ? ' zoomed' : ''}`}
        onClick={(e) => {
          if (swiped.current || drag.current?.moved) { swiped.current = false; drag.current = null; return }
          if (e.target === img.current) toggle({ x: e.clientX, y: e.clientY })
          else close()
        }}
        onPointerDown={(e) => {
          drag.current = null
          if (zoom && e.pointerType === 'mouse' && pane.current) drag.current = { x: e.clientX, y: e.clientY, l: pane.current.scrollLeft, t: pane.current.scrollTop, moved: false }
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !(e.buttons & 1) || !pane.current) return
          if (Math.abs(e.clientX - d.x) + Math.abs(e.clientY - d.y) > 5) d.moved = true
          pane.current.scrollTo(d.l - (e.clientX - d.x), d.t - (e.clientY - d.y))
        }}
        onTouchStart={(e) => {
          swiped.current = false
          // Đang phóng to hoặc chụm hai ngón: để trình duyệt tự cuộn / zoom.
          touch.current = !zoom && e.touches.length === 1 && (window.visualViewport?.scale ?? 1) < 1.05 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
        }}
        onTouchEnd={(e) => {
          const t = touch.current, c = e.changedTouches[0]
          touch.current = null
          if (!t) return
          const dx = c.clientX - t.x, dy = c.clientY - t.y
          if (n > 1 && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) { swiped.current = true; go(dx < 0 ? 1 : -1) }
          else if (dy > 90 && dy > Math.abs(dx) * 1.3) { swiped.current = true; close() }
          else if (e.target === img.current && Math.abs(dx) < 10 && Math.abs(dy) < 10) {
            // Chạm ngay sau khi vuốt có thể không sinh ra click → tự xử lý, chặn click đi kèm để không đổi hai lần.
            if (e.cancelable) e.preventDefault()
            toggle({ x: c.clientX, y: c.clientY })
          }
        }}>
        {bad ? <p className="lb-bad">Không tải được ảnh này.</p>
          // eslint-disable-next-line @next/next/no-img-element
          : <img key={s.src} ref={img} src={s.src} alt={s.alt} draggable={false} style={zoom ? { width: zoom, maxWidth: 'none', maxHeight: 'none' } : undefined} onError={() => setBad(true)} />}
      </div>
      <div className="lb-top">
        {n > 1 && <span className="lb-n" aria-live="polite">{req.i + 1} / {n}</span>}
        <button type="button" onClick={() => toggle()} disabled={bad} aria-label={zoom ? 'Thu nhỏ' : 'Phóng to'} title={zoom ? 'Thu nhỏ' : 'Phóng to'}><Icon name={zoom ? 'minus' : 'plus'} /></button>
        <button type="button" onClick={close} aria-label="Đóng" title="Đóng (Esc)"><Icon name="close" /></button>
      </div>
      {n > 1 && <>
        <button type="button" className="lb-nav prev" onClick={() => go(-1)} aria-label="Ảnh trước"><Icon name="arrow-right" /></button>
        <button type="button" className="lb-nav next" onClick={() => go(1)} aria-label="Ảnh sau"><Icon name="arrow-right" /></button>
      </>}
      {s.alt && !zoom && <p className="lb-cap">{s.alt}</p>}
    </dialog>
  )
}
