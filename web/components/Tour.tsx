'use client'

/*
 * Hướng dẫn cho người mới:
 *   1. Bảng "Bạn đến đây để làm gì?": tự mở một lần khi khách mới vào trang chủ. Khách vào thẳng bài viết, sản phẩm
 *      (từ Google, Facebook) đã có mục đích sẵn nên không bị chặn. Mở lại bằng nút ở trang chủ, menu điện thoại, chân trang.
 *   2. Chọn xong → sang đúng trang → chỉ dẫn 2–4 điểm chính của trang đó. Khách bấm vào trang được bình thường trong lúc xem.
 * Tắt phần tự mở: Quản trị → Cài đặt (tour_on). Thống kê: sự kiện tour_* (server/events.go).
 */

import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { cleanPath } from '@/lib/ctv-link'
import { ev } from '@/lib/ev'
import { store } from '@/lib/nudge'
import { STEPS, tourGoals, type Goal, type Step, type TourHave } from '@/lib/tour'
import { Icon } from './Icon'
import { Modal } from './Promo'

const SEEN = 'aihd_tour', DAY1 = 'aihd_day1', OPEN = 'aihd-tour'
const BOT = /bot|crawl|spider|slurp|lighthouse|headless/i

export function TourButton({ className, children }: { className?: string; children: React.ReactNode }) {
  return <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(OPEN))}>{children}</button>
}

export default function Tour({ auto, have }: { auto: boolean; have: TourHave }) {
  const path = cleanPath(usePathname() || '/')
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [goal, setGoal] = useState<Goal | null>(null)
  const [steps, setSteps] = useState<Step[]>([])
  const waiting = useRef('') // trang đang chuyển tới, tới nơi thì bắt đầu chỉ dẫn
  const goals = tourGoals(have)

  const show = useCallback((how: string) => { setSteps([]); setGoal(null); setOpen(true); store.set(SEEN, '1'); ev('tour_view', { l: how }) }, [])

  useEffect(() => {
    const on = () => show('button')
    window.addEventListener(OPEN, on)
    return () => window.removeEventListener(OPEN, on)
  }, [show])

  useEffect(() => {
    if (!auto || path !== '/' || store.get(SEEN) || BOT.test(navigator.userAgent)) return
    const first = store.get(DAY1)
    if (first && first !== new Date().toLocaleDateString('en-CA')) return // khách cũ, đã vào site từ hôm trước
    let t: ReturnType<typeof setTimeout>
    const go = () => {
      if (store.get(SEEN)) return
      if (document.visibilityState !== 'visible' || document.querySelector('dialog[open], .menu.open')) { t = setTimeout(go, 2000); return }
      show('auto')
    }
    t = setTimeout(go, 1500)
    return () => clearTimeout(t)
  }, [auto, path, show])

  // Đổi trang: dừng chỉ dẫn cũ; nếu là trang vừa chọn thì bắt đầu chỉ dẫn mới.
  useEffect(() => {
    setSteps([])
    if (waiting.current !== path) { waiting.current = ''; return }
    waiting.current = ''
    const t = setTimeout(() => setSteps(STEPS[path] ?? []), 700)
    return () => clearTimeout(t)
  }, [path])

  const pick = (g: Goal, label: string) => {
    ev('tour_pick', { l: label })
    if (g.options) { setGoal(g); return }
    setOpen(false)
    if (g.chat) { window.dispatchEvent(new CustomEvent('aihd-chat', { detail: { q: g.chat } })); return }
    if (!g.href) return
    if (/^https:/.test(g.href)) { window.open(g.href, '_blank', 'noopener'); return }
    const to = g.href.split(/[?#]/)[0]
    if (to === path) setTimeout(() => setSteps(STEPS[path] ?? []), 250)
    else waiting.current = to
    if (g.href !== path) router.push(g.href)
  }
  const close = () => { if (open) ev('tour_close', { l: goal?.id ?? 'start' }); setOpen(false) }
  const list = goal?.options ?? goals

  return (
    <>
      <Modal open={open} onClose={close} label="Chọn mục đích của bạn" className="tour-dlg">
        <div className="tour-body">
          {goal && <button type="button" className="tour-back" onClick={() => setGoal(null)}><Icon name="arrow-left" /> Chọn lại</button>}
          <h2>{goal ? goal.ask : 'Bạn đến đây để làm gì?'}</h2>
          {!goal && <p>Chọn một mục, mình đưa bạn tới đúng chỗ và chỉ cách dùng.</p>}
          <ul key={goal?.id ?? ''}>
            {list.map((g) => (
              <li key={g.id}>
                <button type="button" onClick={() => pick(g, goal ? `${goal.id}/${g.id}` : g.id)}>
                  <span className="dd-ico"><Icon name={g.icon} /></span>
                  <span><b>{g.title}</b><small>{g.desc}</small></span>
                  <Icon name={/^https:/.test(g.href ?? '') ? 'external' : 'chevron-right'} />
                </button>
              </li>
            ))}
          </ul>
          {!goal && <button type="button" className="tour-skip" onClick={close}>Để tôi tự xem</button>}
        </div>
      </Modal>
      {steps.length > 0 && <Spotlight key={path} all={steps} onEnd={(done) => { setSteps([]); ev('tour_end', { l: `${path}|${done ? 'done' : 'skip'}` }) }} />}
    </>
  )
}

/** Phần tử đầu tiên đang hiện (nhiều selector cho máy tính / điện thoại). */
function find(sel: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(sel)) {
    const r = el.getBoundingClientRect()
    if (r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden') return el
  }
  return null
}
const fixed = (el: Element | null): boolean => !!el && (/fixed|sticky/.test(getComputedStyle(el).position) || fixed(el.parentElement))

function Spotlight({ all, onEnd }: { all: Step[]; onEnd: (done: boolean) => void }) {
  const [steps] = useState(() => all.filter((s) => find(s.at)))
  const [i, setI] = useState(0)
  const [box, setBox] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const pop = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null)
  const end = useRef(onEnd)
  end.current = onEnd
  const step = steps[i]

  useEffect(() => { if (!steps.length) end.current(true) }, [steps])

  // Đưa phần tử vào tầm nhìn rồi bám theo nó mỗi khung hình (cuộn, đổi cỡ, ảnh tải xong đẩy trang xuống).
  useEffect(() => {
    if (!step) return
    const first = find(step.at)
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (first && !fixed(first)) {
      const r = first.getBoundingClientRect()
      const room = innerHeight * (innerWidth <= 760 ? 0.55 : 0.8)
      scrollTo({ top: scrollY + r.top - Math.max(130, (room - r.height) / 2), behavior: calm ? 'auto' : 'smooth' })
    } else if (first?.closest('.topbar')) scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' })
    let raf = 0, last = ''
    const follow = () => {
      raf = requestAnimationFrame(follow)
      const el = find(step.at)
      if (!el) return
      const r = el.getBoundingClientRect(), pad = 8
      const b = { x: Math.max(4, r.left - pad), y: r.top - pad, w: 0, h: Math.min(r.height, innerHeight * 0.6) + pad * 2 }
      b.w = Math.min(innerWidth - 4, r.right + pad) - b.x
      const p = pop.current?.getBoundingClientRect()
      const key = [b.x, b.y, b.w, b.h, p?.width, p?.height, innerWidth, innerHeight].map((v) => Math.round(v ?? 0)).join()
      if (key === last) return
      last = key
      setBox(b)
      if (!p) return
      const fit = (v: number, max: number) => Math.max(12, Math.min(v, max - 12))
      const below = b.y + b.h + 12, above = b.y - p.height - 12
      const top = below + p.height <= innerHeight - 12 ? below : above >= 12 ? above : innerHeight - p.height - 12
      setPos({ left: fit(b.x + b.w / 2 - p.width / 2, innerWidth - p.width), top: fit(top, innerHeight - p.height) })
    }
    follow()
    pop.current?.focus({ preventScroll: true })
    return () => cancelAnimationFrame(raf)
  }, [step])

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') end.current(false) }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])

  if (!step) return null
  const lastStep = i === steps.length - 1
  return (
    <>
      {box && <div className="tour-hole" aria-hidden="true" style={{ transform: `translate(${box.x}px, ${box.y}px)`, width: box.w, height: box.h }} />}
      <div ref={pop} className="tour-pop" role="dialog" aria-label="Hướng dẫn trang này" tabIndex={-1} style={pos ? { left: pos.left, top: pos.top } : { visibility: 'hidden' }}>
        <div aria-live="polite"><b>{step.title}</b><p>{step.text}</p></div>
        <div className="tour-nav">
          <small>{i + 1}/{steps.length}</small>
          {!lastStep && <button type="button" className="tour-skip" onClick={() => onEnd(false)}>Bỏ qua</button>}
          {i > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setI(i - 1)}>Trước</button>}
          <button type="button" className="btn btn-primary btn-sm" onClick={() => (lastStep ? onEnd(true) : setI(i + 1))}>{lastStep ? 'Đã hiểu' : 'Tiếp'}</button>
        </div>
      </div>
    </>
  )
}
