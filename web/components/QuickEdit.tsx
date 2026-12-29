'use client'

/*
 * Sửa nhanh ngay trên trang khách, chỉ khi trình duyệt đang đăng nhập quản trị.
 *   EditTarget    — đặt trong trang chi tiết, cho biết trang này là nội dung nào
 *   QuickEditHost — đặt một lần ở layout: nút "Sửa nhanh" + ngăn kéo
 * Form là trang /admin/sua-nhanh/… trong iframe cùng origin: CSS quản trị không lẫn vào site.
 */

import { useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ADMIN_FLAG, hasAdminFlag, setAdminFlag, type QuickMsg } from '@/lib/admin-flag'
import { purgeSite } from '@/lib/client-api'
import { Icon } from './Icon'

type Target = { res: 'articles' | 'products' | 'pages' | 'parts' | 'builds' | 'lessons'; id: number }
const ONE: Record<Target['res'], string> = { articles: 'bài viết', products: 'sản phẩm', pages: 'trang', parts: 'linh kiện', builds: 'công thức', lessons: 'bài học' }

let current: Target | null = null
const subs = new Set<() => void>()
const publish = (t: Target | null) => { current = t; subs.forEach((f) => f()) }
const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }

export function EditTarget({ res, id }: Target) {
  useEffect(() => {
    if (!(id > 0)) return
    const t = { res, id }
    publish(t)
    return () => { if (current === t) publish(null) }
  }, [res, id])
  return null
}

export function QuickEditHost() {
  const target = useSyncExternalStore(subscribe, () => current, () => null)
  const [admin, setAdmin] = useState(false)
  const [open, setOpen] = useState<Target | null>(null)
  const router = useRouter()
  const frame = useRef<HTMLIFrameElement>(null)
  const btn = useRef<HTMLButtonElement>(null)
  const dirty = useRef(false)
  const hidden = useRef(false) // nội dung đang ẩn với khách
  const pending = useRef(false) // đã ghi dữ liệu nhưng cache trang khách chưa xoá xong

  useEffect(() => {
    const check = () => {
      if (!hasAdminFlag()) { setAdmin(false); return }
      fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => {
        if (r.status === 401) setAdminFlag(false) // hết phiên
        setAdmin(r.ok)
      }).catch(() => {})
    }
    check()
    const on = (e: StorageEvent) => { if (e.key === ADMIN_FLAG) check() } // đăng nhập / đăng xuất ở tab khác
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])

  // Nội dung đang ẩn thì trang này là 404: làm mới sẽ khiến Next tải lại cả trang và mất ngăn kéo, nên giữ nguyên
  // để admin còn bật hiện lại được. Link xem trước (?xem=…) vẫn mở được bản ẩn nên làm mới bình thường.
  const refresh = useCallback(() => {
    if (!hidden.current || new URLSearchParams(location.search).has('xem')) router.refresh()
  }, [router])

  const close = useCallback(() => {
    if (dirty.current && !window.confirm('Có thay đổi chưa lưu. Đóng và bỏ các thay đổi này?')) return
    dirty.current = false
    setOpen(null)
    // Đóng ngay sau khi lưu: khung iframe mất trước khi kịp xoá cache → trang này làm thay.
    if (pending.current) { pending.current = false; purgeSite().then(refresh) }
    btn.current?.focus()
  }, [refresh])

  useEffect(() => {
    if (!open) return
    const msg = (e: MessageEvent<QuickMsg>) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return
      const m = e.data
      if (m?.aihdQuick === 'dirty') dirty.current = m.on
      else if (m?.aihdQuick === 'visible') hidden.current = !m.on
      else if (m?.aihdQuick === 'write') pending.current = true
      else if (m?.aihdQuick === 'purged') { pending.current = false; refresh() }
      else if (m?.aihdQuick === 'close') close()
    }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('message', msg)
    window.addEventListener('keydown', key)
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('message', msg); window.removeEventListener('keydown', key); document.body.style.overflow = old }
  }, [open, close, refresh])

  return (
    <>
      {admin && target && (
        <button ref={btn} type="button" className="qe-btn" onClick={() => setOpen(target)} aria-haspopup="dialog" title={`Sửa nhanh ${ONE[target.res]} này`}>
          <Pencil /><span>Sửa nhanh</span>
        </button>
      )}
      {open && (
        <div className="qe-scrim" onClick={(e) => e.target === e.currentTarget && close()}>
          <div className="qe-panel" role="dialog" aria-modal="true" aria-label={`Sửa nhanh ${ONE[open.res]}`}>
            <div className="qe-head">
              <b>Sửa nhanh {ONE[open.res]}</b>
              <a href={`/admin/${open.res}/${open.id}`} target="_blank" rel="noopener">Sửa đầy đủ</a>
              <button type="button" onClick={close} aria-label="Đóng"><Icon name="close" /></button>
            </div>
            <iframe ref={frame} src={`/admin/sua-nhanh/${open.res}/${open.id}`} title={`Form sửa ${ONE[open.res]}`} onLoad={() => frame.current?.focus()} />
          </div>
        </div>
      )}
    </>
  )
}

const Pencil = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16zM14 6l4 4" /></svg>
)
