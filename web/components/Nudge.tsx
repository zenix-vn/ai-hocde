'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { call } from '@/lib/client-api'
import { cleanPath } from '@/lib/ctv-link'
import { acted, DAY, getMe, inAppBrowser, joined, loginHere, nudgeEv, setIntent, setJoined, shown, snooze, snoozed, store, takeIntent, tired, type NudgeKind, type NudgeMe } from '@/lib/nudge'
import { splitLabel } from '@/lib/icons'
import { thumbOf } from '@/lib/img'
import { getPersonal, type PCard } from '@/lib/personal'
import { affPrice, priceLabel } from '@/lib/text'
import { useCart } from './Cart'
import { Icon } from './Icon'
import { Modal, noPromo } from './Promo'
import { useSeller } from './SellerContext'

/*
 * Lời mời đăng nhập (Google) và vào nhóm Facebook, đặt đúng lúc khách cần:
 *   SaveOrder  — trang đơn hàng: lưu đơn vào tài khoản
 *   AfterFw    — ngay dưới khung nạp: sau khi nạp xong / tải file (theo dõi bản mới) hoặc nạp lỗi (hỏi nhóm)
 *   GroupStrip — cuối trang mạch, hướng dẫn, sản phẩm
 *   NudgeCard  — khách quay lại từ ngày thứ hai hoặc đã xem 4 trang (máy tính: thẻ nổi; điện thoại: nằm trước chân trang)
 *   InAppLogin — khách bấm đăng nhập trong trình duyệt của Facebook/Zalo → hướng dẫn mở bằng Chrome/Safari
 * Quy tắc tắt/ẩn và thống kê: lib/nudge.ts.
 */

const post = (path: string, json: unknown) => call(path, { method: 'POST', headers: { 'X-Requested-With': 'aihd' }, json })

/** Gọi cb một lần khi phần tử thật sự hiện trong khung nhìn. */
function useSeen(ref: RefObject<HTMLElement | null>, on: boolean, cb: () => void) {
  const fn = useRef(cb)
  fn.current = cb
  useEffect(() => {
    const el = ref.current
    if (!on || !el) return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn.current() } }, { threshold: 0.5 })
    io.observe(el)
    return () => io.disconnect()
  }, [ref, on])
}

function GroupLink({ place, className, children }: { place: string; className: string; children: React.ReactNode }) {
  const url = useSeller()?.community
  if (!url) return null
  return (
    <a className={className} href={url} target="_blank" rel="noopener" data-ev="community" data-ev-l={place}
      onClick={() => { nudgeEv('click', place, 'group'); setJoined() }}>{children}</a>
  )
}

const CloseBtn = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="nudge-x" onClick={onClick} aria-label="Đóng lời mời"><Icon name="close" /></button>
)

/* ---------------- cuối trang mạch / hướng dẫn / sản phẩm ---------------- */

const STRIP = {
  board: ['Hỏi cộng đồng về mạch này', 'Nối dây, chọn cổng, lỗi khi nạp: đăng ảnh mạch lên nhóm để hỏi và xem bài của người khác.'],
  guide: ['Làm theo mà bị vướng?', 'Chụp lại bước đang mắc rồi hỏi trong nhóm.'],
  product: ['Muốn hỏi thêm trước khi mua?', 'Vào nhóm để hỏi kinh nghiệm và xem sản phẩm mọi người tự làm.'],
} as const

export function GroupStrip({ place }: { place: keyof typeof STRIP }) {
  const x = useSeller()
  const ref = useRef<HTMLElement>(null)
  const [hide, setHide] = useState(false)
  useEffect(() => setHide(joined()), [])
  const on = !!x?.community && !hide
  useSeen(ref, on, () => nudgeEv('view', place, 'group'))
  if (!x || !on) return null
  const [title, text] = STRIP[place]
  return (
    <aside ref={ref} className="nudge nudge-strip" aria-label={title}>
      <span className="nudge-ico fb"><Icon name="users" /></span>
      <div className="nudge-txt"><b>{title}</b><p>{text}</p></div>
      <GroupLink place={place} className="btn btn-ghost nudge-fb">Vào nhóm Facebook</GroupLink>
    </aside>
  )
}

/* ---------------- trang đơn hàng ---------------- */

export function SaveOrder({ code, phone, linked, digital }: { code: string; phone: string; linked: boolean; digital: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [me, setMe] = useState<NudgeMe | null>(null)
  const [state, setState] = useState<'' | 'busy' | 'done'>('')
  const [err, setErr] = useState('')

  const save = useCallback(async () => {
    setState('busy'); setErr('')
    try { await post('/api/account/orders/link', { code, phone }); setState('done') }
    catch (e) { setErr((e as Error).message); setState('') }
  }, [code, phone])

  useEffect(() => {
    getMe().then((m) => {
      setMe(m)
      if (m.user && takeIntent((i) => i.k === 'order' && i.code === code)) save()
    })
  }, [code, save])

  const ask = !!me && !!phone && !linked && state !== 'done' && (!!me.user || me.google)
  useSeen(ref, ask, () => nudgeEv('view', 'order', 'account'))
  if (state === 'done') return <div className="callout nudge-gap" role="status"><Icon name="check-circle" /> Đã lưu đơn vào tài khoản <b>{me?.user?.email}</b>. Xem lại ở <a href="/tai-khoan#don-hang">trang cá nhân</a>.</div>
  if (!ask) return null
  return (
    <div ref={ref} className="nudge nudge-gap">
      <span className="nudge-ico"><Icon name="receipt" /></span>
      <div className="nudge-txt">
        <b>Lưu đơn này vào tài khoản</b>
        <p>Theo dõi giao hàng{digital ? ' và tải lại firmware' : ''} mà không cần nhớ mã đơn. Cửa hàng cập nhật đơn thì có thông báo trong trang cá nhân.</p>
        {err && <p className="nudge-err" role="alert">{err}</p>}
      </div>
      {me!.user
        ? <button type="button" className="btn btn-primary" disabled={state === 'busy'} onClick={() => { nudgeEv('click', 'order', 'account'); save() }}>{state === 'busy' ? 'Đang lưu…' : 'Lưu đơn'}</button>
        : <a className="btn btn-primary" href={loginHere()} onClick={() => { nudgeEv('click', 'order', 'account'); setIntent({ k: 'order', code }) }}>Lưu bằng Google</a>}
    </div>
  )
}

/* ---------------- sau khi nạp / tải firmware ---------------- */

/** EvTracker báo kết quả nạp, lượt tải qua sự kiện này. */
export const FW_EVENT = 'aihd-fw'
export interface FwEvent { s: 'ok' | 'err' | 'download'; id?: number }

export function AfterFw({ id }: { id?: number }) {
  const x = useSeller()
  const ref = useRef<HTMLDivElement>(null)
  const [mode, setMode] = useState<'' | FwEvent['s'] | 'back'>('')
  const [me, setMe] = useState<NudgeMe | null>(null)
  const [follow, setFollow] = useState<'' | 'busy' | 'on'>('')
  const [err, setErr] = useState('')

  const turnOn = useCallback(async () => {
    setFollow('busy'); setErr('')
    try { await post('/api/account/follows', { firmware_id: id, on: true }); setFollow('on') }
    catch (e) { setErr((e as Error).message); setFollow('') }
  }, [id])

  // Quay lại sau khi đăng nhập: bật theo dõi luôn.
  useEffect(() => {
    if (!id || store.get('aihd_intent', 'session') === null) return
    getMe().then((m) => {
      if (!m.user || !takeIntent((i) => i.k === 'follow' && i.id === id)) return
      setMe(m); setMode('back'); turnOn()
    })
  }, [id, turnOn])

  useEffect(() => {
    const on = async (e: Event) => {
      const d = (e as CustomEvent<FwEvent>).detail
      if (id && d.id && d.id !== id) return
      if (d.s !== 'err' && snoozed()) return
      const m = await getMe()
      setMe(m)
      if (id && m.user) {
        const r = await call<{ items: { id: number }[] | null }>('/api/account/follows').catch(() => null)
        if (r?.items?.some((f) => f.id === id)) setFollow('on')
      }
      setMode(d.s)
    }
    window.addEventListener(FW_EVENT, on)
    return () => window.removeEventListener(FW_EVENT, on)
  }, [id])

  const group = !!x?.community
  const canFollow = !!id && !!me && (!!me.user || me.google)
  const kind: NudgeKind = mode !== 'err' && canFollow ? 'account' : 'group'
  const place = mode === 'err' ? 'flash_err' : mode === 'download' ? 'download' : 'flash_ok'
  const show = !!mode && (kind === 'account' || group)
  useSeen(ref, show && mode !== 'back' && !(kind === 'account' && follow === 'on'), () => nudgeEv('view', place, kind))
  useEffect(() => { if (show) ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [show, mode])
  if (!show) return null

  const close = () => { nudgeEv('close', place, kind); snooze(); setMode('') }
  if (mode === 'err') {
    return (
      <div ref={ref} className="nudge nudge-fw warn" role="status">
        <CloseBtn onClick={() => { nudgeEv('close', place, kind); setMode('') }} />
        <span className="nudge-ico"><Icon name="alert" /></span>
        <div className="nudge-txt"><b>Nạp chưa được?</b><p>Thử cáp USB khác, hoặc giữ nút BOOT khi cắm rồi nạp lại. Vẫn lỗi thì chụp màn hình và hỏi trong nhóm.</p></div>
        <GroupLink place={place} className="btn btn-ghost nudge-fb">Hỏi trong nhóm Facebook</GroupLink>
      </div>
    )
  }
  const title = follow === 'on' ? 'Đã bật báo bản mới' : mode === 'download' ? 'Muốn biết khi firmware này có bản mới?' : 'Nạp xong rồi!'
  const text = follow === 'on' ? 'Khi firmware này lên phiên bản mới, bạn sẽ thấy thông báo ở trang cá nhân.'
    : canFollow ? 'Bật thông báo để biết khi firmware này có bản mới. Thông báo nằm trong trang cá nhân của bạn.'
    : 'Chụp thành quả khoe với mọi người trong nhóm.'
  return (
    <div ref={ref} className="nudge nudge-fw" role="status">
      <CloseBtn onClick={follow === 'on' ? () => setMode('') : close} />
      <span className="nudge-ico"><Icon name={follow === 'on' || mode === 'ok' ? 'check-circle' : 'bell'} /></span>
      <div className="nudge-txt"><b>{title}</b><p>{text}</p>{err && <p className="nudge-err" role="alert">{err}</p>}</div>
      <div className="nudge-act">
        {canFollow && follow !== 'on' && (me!.user
          ? <button type="button" className="btn btn-primary" disabled={follow === 'busy'} onClick={() => { nudgeEv('click', place, 'account'); turnOn() }}><Icon name="bell" /> {follow === 'busy' ? 'Đang bật…' : 'Báo tôi khi có bản mới'}</button>
          : <a className="btn btn-primary" href={loginHere()} onClick={() => { nudgeEv('click', place, 'account'); setIntent({ k: 'follow', id: id! }) }}><Icon name="bell" /> Báo tôi khi có bản mới</a>)}
        {group && <GroupLink place={place} className={canFollow ? 'nudge-link' : 'btn btn-ghost nudge-fb'}>Khoe thành quả trong nhóm</GroupLink>}
      </div>
    </div>
  )
}

/* ---------------- khách quay lại ---------------- */

const SEEN = 'aihd_nudge_seen', DAY1 = 'aihd_day1', PV = 'aihd_pv'
const today = () => new Date().toLocaleDateString('en-CA')

/** Món trong thẻ: chọn theo việc khách đang làm dở, việc nào gần mua hàng hơn thì mời trước. */
type Card = { k: 'cart'; n: number } | { k: 'follow'; id: number; name: string } | { k: 'product'; p: PCard } | { k: 'account' } | { k: 'group' }

export function NudgeCard() {
  const path = cleanPath(usePathname() || '/')
  const x = useSeller()
  const { count, ready, items } = useCart()
  const ref = useRef<HTMLElement>(null)
  const [card, setCard] = useState<Card | null>(null)
  const [me, setMe] = useState<NudgeMe | null>(null)
  const [done, setDone] = useState('')
  const group = !!x?.community
  const cart = useRef({ count, items })
  cart.current = { count, items }

  // Đăng nhập từ thẻ "báo bản mới" rồi quay lại: bật theo dõi luôn (trang mạch/đơn hàng đã có AfterFw lo).
  useEffect(() => {
    if (/^\/(mach|don-hang)\//.test(location.pathname) || store.get('aihd_intent', 'session') === null) return
    let id = 0
    getMe().then(async (m) => {
      if (!m.user || !takeIntent((i) => { if (i.k === 'follow') id = i.id; return i.k === 'follow' })) return
      try { await post('/api/account/follows', { firmware_id: id, on: true }); setDone('Đã bật báo bản mới. Thông báo sẽ nằm trong trang cá nhân.') }
      catch (e) { setDone((e as Error).message) }
      setCard({ k: 'follow', id, name: '' })
    })
  }, [])

  useEffect(() => {
    if (!ready) return
    setCard(null)
    if (!store.get(DAY1)) store.set(DAY1, today())
    const pv = Number(store.get(PV, 'session') || 0) + 1
    store.set(PV, String(pv), 'session')
    if (noPromo(path) || snoozed()) return
    const back = store.get(DAY1) !== today()
    const inCart = cart.current.count > 0
    if (!back && pv < (inCart ? 3 : 4)) return
    if (Date.now() - Number(store.get(SEEN) || 0) < 2 * DAY) return
    let live = true
    let t: ReturnType<typeof setTimeout>
    // Đợi khách đọc một lúc; đang có popup, hộp quà hay lời mời khác thì chờ tiếp.
    const attempt = async () => {
      if (!live) return
      if (document.visibilityState !== 'visible' || document.querySelector('dialog[open], .tour-pop, ewt-install-dialog, .gift-fab-wrap, .gift-chip, .nudge-fw')) { t = setTimeout(attempt, 3000); return }
      const [m, d] = await Promise.all([getMe(), getPersonal({ n: 0 }).catch(() => null)])
      if (!live) return
      setMe(m)
      const canLogin = !m.user && m.google
      const r = d?.resume
      const list: (Card | false | null | undefined)[] = [
        cart.current.count > 0 && { k: 'cart', n: cart.current.count },
        !!d?.fw && !d.fw.following && (!!m.user || canLogin) && { k: 'follow', id: d.fw.id, name: d.fw.name },
        back && r && path !== `/san-pham/${r.slug}` && !cart.current.items.some((i) => i.id === r.id) && { k: 'product', p: r },
        canLogin && { k: 'account' },
        group && !joined() && { k: 'group' },
      ]
      setCard((list.filter(Boolean) as Card[]).find((c) => !tired(c.k)) ?? null)
    }
    t = setTimeout(attempt, 12000)
    return () => { live = false; clearTimeout(t) }
  }, [path, group, ready])

  useSeen(ref, !!card, () => { nudgeEv('view', 'card', card!.k); shown(card!.k); store.set(SEEN, String(Date.now())) })
  if (!card) return null
  const close = () => { nudgeEv('close', 'card', card.k); snooze(); setCard(null) }
  const click = () => { nudgeEv('click', 'card', card.k); acted(card.k) }
  const follow = async () => {
    if (card.k !== 'follow') return
    click()
    try { await post('/api/account/follows', { firmware_id: card.id, on: true }); setDone('Đã bật. Có bản mới bạn sẽ thấy ở trang cá nhân.') }
    catch (e) { setDone((e as Error).message) }
  }
  return (
    <div className="nudge-card-wrap">
      <aside ref={ref} className="nudge nudge-card" aria-label="Gợi ý">
        <CloseBtn onClick={done ? () => setCard(null) : close} />
        {done ? <div className="nudge-txt" role="status"><p>{done}</p></div>
        : card.k === 'cart' ? <>
          <span className="nudge-ico"><Icon name="cart" /></span>
          <div className="nudge-txt"><b>Giỏ hàng của bạn còn {card.n} món</b><p>Đặt hàng không cần tài khoản.</p></div>
          <Link className="btn btn-primary" href="/gio-hang" onClick={click}>Xem giỏ hàng</Link>
        </> : card.k === 'follow' ? <>
          <span className="nudge-ico"><Icon name="bell" /></span>
          <div className="nudge-txt"><b>Báo khi {splitLabel(card.name).text} có bản mới?</b><p>Bạn đã nạp hoặc tải firmware này. Có bản mới, thông báo sẽ nằm trong trang cá nhân.</p></div>
          {me?.user
            ? <button type="button" className="btn btn-primary" onClick={follow}>Báo cho tôi</button>
            : <a className="btn btn-primary" href={loginHere()} onClick={() => { click(); setIntent({ k: 'follow', id: card.id }) }}>Báo cho tôi</a>}
        </> : card.k === 'product' ? <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {card.p.image ? <img className="nudge-pic" src={thumbOf(card.p.image)} alt="" /> : <span className="nudge-ico"><Icon name="box" /></span>}
          <div className="nudge-txt"><b>Xem tiếp {splitLabel(card.p.name).text}?</b><p>{Number(card.p.affiliate) ? affPrice(Number(card.p.price)) : priceLabel(Number(card.p.price))}</p></div>
          <Link className="btn btn-primary" href={`/san-pham/${card.p.slug}`} onClick={click}>Xem sản phẩm</Link>
        </> : card.k === 'account' ? <>
          <span className="nudge-ico"><Icon name="user" /></span>
          <div className="nudge-txt"><b>Đăng nhập để đỡ phải nhớ</b><p>Lưu đơn hàng, địa chỉ giao và nhận thông báo khi firmware bạn dùng có bản mới.</p></div>
          <a className="btn btn-primary" href={loginHere()} onClick={click}>Đăng nhập bằng Google</a>
        </> : <>
          <span className="nudge-ico fb"><Icon name="users" /></span>
          <div className="nudge-txt"><b>{x?.communityName || 'Cộng đồng Maker Việt Nam'}</b><p>Hỏi lỗi, xem mọi người đang làm gì và khoe sản phẩm của bạn.</p></div>
          <GroupLink place="card" className="btn btn-ghost nudge-fb">Vào nhóm Facebook</GroupLink>
        </>}
      </aside>
    </div>
  )
}

/* ---------------- trình duyệt nhúng của Facebook, Zalo… ---------------- */

export function InAppLogin() {
  const [open, setOpen] = useState(false)
  const [to, setTo] = useState({ url: '', login: '', android: false })
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!inAppBrowser(navigator.userAgent)) return
    const on = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="/api/account/login"]') as HTMLAnchorElement | null
      if (!a || a.dataset.force) return
      e.preventDefault()
      const next = new URL(a.href).searchParams.get('next') || '/tai-khoan'
      setTo({ url: location.origin + next, login: a.getAttribute('href')!, android: /Android/i.test(navigator.userAgent) })
      setCopied(false); setOpen(true)
    }
    document.addEventListener('click', on, true)
    return () => document.removeEventListener('click', on, true)
  }, [])

  const close = useCallback(() => setOpen(false), [])
  const bare = to.url.replace(/^https?:\/\//, '').replace(/#.*$/, '')
  return (
    <Modal open={open} onClose={close} label="Mở bằng trình duyệt để đăng nhập">
      <div className="promo-body nudge-inapp">
        <h2>Mở bằng {to.android ? 'Chrome' : 'Safari'} để đăng nhập</h2>
        <p>Bạn đang xem trong trình duyệt của ứng dụng khác (Facebook, Zalo…). Google thường không cho đăng nhập ở đây.</p>
        {to.android
          ? <a className="btn btn-primary btn-block" href={`intent://${bare}#Intent;scheme=https;package=com.android.chrome;end`}>Mở bằng Chrome</a>
          : <p>Bấm nút <b>⋯</b> hoặc biểu tượng chia sẻ trên màn hình, chọn <b>Mở trong trình duyệt</b>. Hoặc sao chép link rồi dán vào Safari.</p>}
        <button type="button" className="btn btn-ghost btn-block" onClick={() => navigator.clipboard?.writeText(to.url).then(() => setCopied(true)).catch(() => {})}>
          <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Đã sao chép' : 'Sao chép link trang này'}
        </button>
        <input className="nudge-url" readOnly value={to.url} aria-label="Link trang này" onFocus={(e) => e.target.select()} />
        <p className="muted small">Không đăng nhập vẫn đặt hàng và tải firmware bình thường. <a href={to.login} data-force="1">Vẫn thử đăng nhập ở đây</a></p>
      </div>
    </Modal>
  )
}
