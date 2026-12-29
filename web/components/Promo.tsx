'use client'

import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useCart, type GiftClaim } from './Cart'
import { Icon } from './Icon'
import { call } from '@/lib/client-api'
import { track } from '@/lib/ga'
import { formatVnd } from '@/lib/text'

/*
 * Khuyến mãi phía khách (đặt trong layout site, cấu hình từ /api/site → promo):
 *  - GiftBox: khách xem cửa hàng/sản phẩm đủ `delay` giây (cộng dồn các trang) → hộp quà nổi góc trái hiện ra;
 *    bấm mở → server bốc thăm → hiện quà. Quà lưu trong giỏ (useCart().gift) và tự gắn vào đơn ở bước thanh toán.
 *    Đã có quà → nút nhỏ "Quà của bạn". Mở hộp mới sau `cooldown_days` ngày (tính từ lần mở trước).
 *  - PromoPopup: popup do admin đặt (ảnh/chữ/nút), hiện sau `delay` giây, nhắc lại sau `every_days` ngày.
 */

export interface GiftConf { title: string; lead: string; delay: number; cooldown_days: number }
export interface PopupConf { id: number; title: string; body: string; image: string; hide_text?: number; button_label: string; link: string; pages: string; delay: number; every_days: number; updated_at: string }

const AT_KEY = 'aihd_gift_at'        // lần mở hộp gần nhất (ms)
const SEEN_KEY = 'aihd_gift_seen'     // sessionStorage: số giây đã xem trang cửa hàng/sản phẩm trong phiên
const HIDE_KEY = 'aihd_gift_hide'     // sessionStorage: khách bấm × ẩn hộp trong phiên này
const DAY = 86400000

const browsing = (p: string) => p === '/cua-hang' || p.startsWith('/san-pham/') || p === '/tim-kiem'
export const noPromo = (p: string) => /^\/(gio-hang|thanh-toan|don-hang|tai-khoan|tra-cuu-don-hang)/.test(p)

function untilText(iso: string) {
  const d = new Date(iso)
  if (isNaN(+d)) return ''
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getHours())}:${p(d.getMinutes())} ngày ${p(d.getDate())}/${p(d.getMonth() + 1)}`
}

/** Hộp thoại dùng <dialog> gốc: Esc/bấm nền để đóng, giữ focus bên trong. */
export function Modal({ open, onClose, label, className, children }: { open: boolean; onClose: () => void; label: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} className={`promo-dlg ${className ?? ''}`} aria-label={label} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose() }}>
      <div className="promo-in">
        <button type="button" className="promo-x" onClick={onClose} aria-label="Đóng"><Icon name="close" /></button>
        {children}
      </div>
    </dialog>
  )
}

function GiftCard({ g, onClose }: { g: GiftClaim; onClose: () => void }) {
  const { count } = useCart()
  const sub = g.kind === 'item' ? 'Quà hiện vật gửi kèm trong hộp hàng' : plainText(g.desc)
  return (
    <div className="gift-won">
      <div className="gift-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ '--i': i } as React.CSSProperties} />)}</div>
      <p className="gift-kicker">Chúc mừng! Bạn nhận được</p>
      {g.image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img className="gift-img" src={g.image} alt={g.name} />
        : <span className="gift-ico"><Icon name={g.kind === 'item' ? 'gift' : g.kind === 'ship' ? 'truck' : 'tag'} /></span>}
      <h2>{g.name}</h2>
      {sub !== g.name && <p className="gift-desc">{sub}</p>}
      {g.description && plainText(g.description) !== sub && <RichText className="muted small" html={g.description} />}
      <ul className="gift-terms">
        <li><Icon name="check-circle" /><span>Quà <b>tự gắn vào đơn</b> khi bạn đặt hàng — không cần nhập mã.</span></li>
        {g.min_subtotal > 0 && <li><Icon name="info" /><span>Áp dụng cho đơn từ {formatVnd(g.min_subtotal)}.</span></li>}
        {g.expires_at && <li><Icon name="clock" /><span>Dùng trước {untilText(g.expires_at)}.</span></li>}
      </ul>
      <div className="gift-act">
        {count > 0
          ? <Link className="btn btn-primary" href="/gio-hang" onClick={onClose}><Icon name="cart" /> Xem giỏ hàng</Link>
          : <Link className="btn btn-primary" href="/cua-hang" onClick={onClose}><Icon name="cart" /> Chọn sản phẩm</Link>}
        <button type="button" className="btn btn-ghost" onClick={onClose}>Tiếp tục xem</button>
      </div>
    </div>
  )
}

export function GiftBox({ conf }: { conf: GiftConf }) {
  const path = usePathname() || '/'
  const { gift, setGift, ready } = useCart()
  const [due, setDue] = useState(false)      // đủ thời gian xem → hiện hộp
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<'closed' | 'shaking' | 'won' | 'err'>('closed')
  const [msg, setMsg] = useState('')
  const [hidden, setHidden] = useState(true)

  const has = !!gift && gift.status === 'open' && new Date(gift.expires_at) > new Date()

  // Quà hết hạn → bỏ khỏi giỏ. Đủ điều kiện mở hộp mới: không giữ quà, qua thời gian chờ, chưa bấm ẩn trong phiên.
  useEffect(() => {
    if (!ready) return
    if (gift && !has) setGift(null)
    const at = Number(localStorage.getItem(AT_KEY) || 0)
    const cool = Math.max(conf.cooldown_days, 0) * DAY
    setHidden(has || sessionStorage.getItem(HIDE_KEY) === '1' || (at > 0 && Date.now() - at < cool))
  }, [ready, gift, has, setGift, conf.cooldown_days])

  // Đếm giây xem trang cửa hàng/sản phẩm (chỉ khi tab đang hiện).
  useEffect(() => {
    if (hidden || due || !browsing(path)) return
    const need = Math.max(conf.delay, 0)
    const tick = () => {
      if (document.visibilityState !== 'visible') return
      const s = Number(sessionStorage.getItem(SEEN_KEY) || 0) + 1
      sessionStorage.setItem(SEEN_KEY, String(s))
      if (s >= need) setDue(true)
    }
    if (Number(sessionStorage.getItem(SEEN_KEY) || 0) >= need) { setDue(true); return }
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [hidden, due, path, conf.delay])

  useEffect(() => { if (due && !hidden) track('gift_box_shown', {}) }, [due, hidden])

  const openBox = useCallback(async () => {
    setPhase('shaking'); setMsg('')
    track('gift_open', {})
    const wait = new Promise((r) => setTimeout(r, 1100)) // để hộp kịp rung
    try {
      const [g] = await Promise.all([call<GiftClaim>('/api/gifts/open', { method: 'POST', json: { prev: gift?.token ?? '' } }), wait])
      localStorage.setItem(AT_KEY, String(Date.now()))
      setGift(g); setPhase('won')
      track('gift_win', { gift_name: g.name, gift_kind: g.kind })
    } catch (e) {
      await wait
      setMsg((e as Error).message); setPhase('err')
      sessionStorage.setItem(HIDE_KEY, '1')
    }
  }, [gift, setGift])

  const close = () => {
    setOpen(false)
    if (phase !== 'won') setPhase('closed')
  }
  const dismiss = () => { sessionStorage.setItem(HIDE_KEY, '1'); setHidden(true) }

  if (!ready || noPromo(path)) return null
  return (
    <>
      {has && !open && (
        <button type="button" className="gift-chip" onClick={() => { setPhase('won'); setOpen(true) }}>
          <Icon name="gift" /> <span>Quà của bạn: <b>{gift!.name}</b></span>
        </button>
      )}
      {!has && due && !hidden && !open && (
        <div className="gift-fab-wrap">
          <button type="button" className="gift-fab" onClick={() => { setPhase('closed'); setOpen(true) }} aria-label={conf.title || 'Mở hộp quà'}>
            <Icon name="gift" />
            <span className="gift-fab-t">{conf.title || 'Bạn có 1 hộp quà!'}<small>Bấm để mở</small></span>
          </button>
          <button type="button" className="gift-fab-x" onClick={dismiss} aria-label="Ẩn hộp quà"><Icon name="close" /></button>
        </div>
      )}
      <Modal open={open} onClose={close} label="Hộp quà" className="gift-dlg">
        {phase === 'won' && gift ? <GiftCard g={gift} onClose={close} /> : (
          <div className="gift-closed">
            <h2>{conf.title || 'Bạn có 1 hộp quà!'}</h2>
            <RichText className="muted" html={conf.lead} />
            <button type="button" className={`gift-big${phase === 'shaking' ? ' shake' : ''}`} onClick={openBox} disabled={phase === 'shaking' || phase === 'err'} aria-label="Mở hộp quà">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <rect x="18" y="52" width="84" height="56" rx="6" className="gb-box" />
                <rect x="12" y="36" width="96" height="20" rx="5" className="gb-lid" />
                <rect x="54" y="36" width="12" height="72" className="gb-rib" />
                <path d="M60 36c-6-14-26-18-26-6 0 7 14 6 26 6zM60 36c6-14 26-18 26-6 0 7-14 6-26 6z" className="gb-bow" />
              </svg>
            </button>
            {phase === 'err'
              ? <p className="err" role="alert">{msg}</p>
              : <button type="button" className="btn btn-primary btn-lg" onClick={openBox} disabled={phase === 'shaking'}>{phase === 'shaking' ? 'Đang mở…' : 'Mở quà ngay'}</button>}
          </div>
        )}
      </Modal>
    </>
  )
}

export function PromoPopup({ p }: { p: PopupConf }) {
  const path = usePathname() || '/'
  const [open, setOpen] = useState(false)
  const key = `aihd_popup_${p.id}`
  const fits = !noPromo(path) && (p.pages === 'home' ? path === '/' : p.pages === 'shop' ? path === '/cua-hang' || path.startsWith('/san-pham/') : true)

  useEffect(() => {
    if (!fits || open) return
    try {
      const [ver, at] = (localStorage.getItem(key) ?? '').split('|')
      const seen = ver === p.updated_at
      if (seen && (p.every_days <= 0 || Date.now() - Number(at) < p.every_days * DAY)) return
    } catch { return }
    const t = setTimeout(() => {
      if (document.querySelector('dialog[open], .tour-pop')) return // đang có hộp thoại khác (hộp quà…) thì thôi
      setOpen(true); track('promo_popup_view', { popup_id: p.id })
    }, Math.max(p.delay, 0) * 1000)
    return () => clearTimeout(t)
  }, [fits, open, key, p.updated_at, p.every_days, p.delay, p.id])

  const close = () => { setOpen(false); localStorage.setItem(key, `${p.updated_at}|${Date.now()}`) }
  const link = /^\/(?!\/)|^https:\/\//.test(p.link) ? p.link : ''
  const go = () => { track('promo_popup_click', { popup_id: p.id }); close() }
  const ext = link.startsWith('https://')
  const img = p.image
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={p.image} alt={p.title} className="promo-img" />
    : null
  const button = p.button_label && link && (ext
    ? <a className="btn btn-primary btn-lg" href={link} target="_blank" rel="noopener" onClick={go}>{p.button_label} <Icon name="arrow-right" /></a>
    : <Link className="btn btn-primary btn-lg" href={link} onClick={go}>{p.button_label} <Icon name="arrow-right" /></Link>)
  if (!fits) return null
  // Có ảnh: ảnh phủ kín popup làm nền, chữ + nút đặt đè lên (dải tối phía dưới để chữ luôn đọc được).
  if (img) {
    const words = !Number(p.hide_text) // ảnh đã có sẵn chữ → chỉ đè nút
    const text = !!((words && (p.title || p.body)) || button)
    return (
      <Modal open={open} onClose={close} label={p.title} className="has-img">
        <div className="promo-hero">
          {link ? (ext ? <a className="promo-bg" href={link} target="_blank" rel="noopener" onClick={go} tabIndex={-1}>{img}</a> : <Link className="promo-bg" href={link} onClick={go} tabIndex={-1}>{img}</Link>) : img}
          {text && (
            <div className={`promo-over${words ? '' : ' only-btn'}`}>
              {words && p.title && <h2>{p.title}</h2>}
              {words && p.body && <RichText className="promo-text" html={p.body} />}
              {button}
            </div>
          )}
        </div>
      </Modal>
    )
  }
  return (
    <Modal open={open} onClose={close} label={p.title}>
      <div className="promo-body">
        <h2>{p.title}</h2>
        <RichText className="promo-text" html={p.body} />
        {button}
      </div>
    </Modal>
  )
}
