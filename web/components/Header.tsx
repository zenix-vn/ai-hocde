'use client'

import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import { Suspense } from 'react'
import { useEffect, useState } from 'react'
import type { MenuItem } from '@/lib/api'
import { CartBadge } from './Cart'
import { Icon, LogoMark, LogoText } from './Icon'
import ThemeToggle from './ThemeToggle'
import { TourButton } from './Tour'
import { safeUrl } from '@/lib/text'
import { deemoji, resolveIcon, splitLabel } from '@/lib/icons'

export function Logo({ name }: { name: string }) {
  return <Link className="logo" href="/" aria-label={`${name} — trang chủ`}><LogoMark /><LogoText /></Link>
}

// Trang dựng theo từng lượt gọi: menu có ở mọi trang, tải trước hết thì mỗi lượt xem bắt server dựng thêm cả chục trang.
// NavProgress vẫn tải trước đúng link khách đang rê / chạm.
const LIVE = /\?|^\/(firmware|cua-hang|kien-thuc|linh-kien|hoc-lap-trinh|tim-kiem)(\/|$)/

function Anchor({ href, newTab, className, children, onClick }: { href: string; newTab?: boolean; className?: string; children: React.ReactNode; onClick?: () => void }) {
  const h = safeUrl(href)
  if (/^https?:/i.test(h) || newTab) return <a className={className} href={h} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener' : undefined} onClick={onClick}>{children}</a>
  return <Link className={className} href={h} prefetch={LIVE.test(h) ? false : undefined} onClick={onClick}>{children}</Link>
}

export interface Cat { slug: string; name: string; icon: string; n: number }

/** Thứ tự menu theo hai hành trình chính: mua hàng (Cửa hàng) và nạp firmware (theo mạch); còn lại giữ thứ tự admin. */
function arrange(menu: MenuItem[], shopOn: boolean): MenuItem[] {
  const isShop = (m: MenuItem) => /^\/cua-hang\/?$/.test(m.url)
  const shop = menu.filter((m) => isShop(m) && shopOn)
  const boards = menu.filter((m) => m.kind === 'boards')
  const rest = menu.filter((m) => !isShop(m) && m.kind !== 'boards')
  return [...shop, ...boards, ...rest]
}

function SearchBox({ className }: { className?: string }) {
  const params = useSearchParams()
  const path = usePathname()
  const q = path === '/tim-kiem' ? params.get('q') ?? '' : ''
  return (
    <form className={`nav-search ${className ?? ''}`} action="/tim-kiem" method="get" role="search">
      <Icon name="search" />
      <input key={q} type="search" name="q" defaultValue={q} placeholder="Tìm sản phẩm, firmware, bài viết…" aria-label="Tìm kiếm trên AI Học Dễ" autoComplete="off" enterKeyHint="search" />
      <button type="submit" className="btn btn-primary btn-sm">Tìm</button>
    </form>
  )
}

export default function Header({ siteName, menu, shopOn, categories = [] }: { siteName: string; menu: MenuItem[]; shopOn: boolean; categories?: Cat[] }) {
  const path = usePathname() || '/'
  const cur = path.replace(/\/$/, '') || '/'
  const [open, setOpen] = useState(false)
  const [dd, setDd] = useState<number | null>(null)

  // Điện thoại: cuộn xuống thì header thu lên cho rộng chỗ xem, cuộn lên là hiện lại.
  const [hid, setHid] = useState(false)
  useEffect(() => {
    let last = window.scrollY, raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const y = window.scrollY
        if (!window.matchMedia('(max-width: 760px)').matches || y < 120) setHid(false)
        else if (y > last + 8) setHid(true)
        else if (y < last - 8) setHid(false)
        last = y
      })
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => { window.removeEventListener('scroll', on); cancelAnimationFrame(raf) }
  }, [])
  useEffect(() => { setOpen(false); setDd(null); setHid(false) }, [path])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDd(null); setOpen(false) } }
    const onClick = (e: MouseEvent) => { if (!(e.target as Element).closest('.dd')) setDd(null) }
    const onTour = () => setOpen(false) // mở bảng chỉ đường từ menu điện thoại: thu menu lại
    document.addEventListener('keydown', onKey); document.addEventListener('click', onClick)
    window.addEventListener('aihd-tour', onTour)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick); window.removeEventListener('aihd-tour', onTour) }
  }, [])

  return (
    <header className={`topbar${hid && !open ? ' hid' : ''}`}>
      <div className="wrap nav">
        <Logo name={siteName} />
        <Suspense fallback={<div className="nav-search" />}><SearchBox /></Suspense>
        <div className="nav-actions">
          <ThemeToggle />
          <AccountLink active={cur === '/tai-khoan'} />
          {shopOn && <CartBadge />}
          <Link className="btn btn-primary btn-sm nav-cta-desktop" prefetch={false} href="/firmware"><Icon name="bolt" /> Nạp firmware</Link>
          <button className="icon-btn burger" type="button" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} aria-controls="mainmenu" onClick={() => setOpen(!open)}>
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
      <div className="subnav"><div className="wrap">
        <nav id="mainmenu" className={`menu${open ? ' open' : ''}`} aria-label="Menu chính">
          {arrange(menu, shopOn).map((m0) => {
            const m: MenuItem = /^\/cua-hang\/?$/.test(m0.url) && categories.length && !m0.children.length
              ? { ...m0, kind: 'shop', children: [
                  ...categories.map((c) => ({ id: 0, label: c.name, url: `/cua-hang?c=${c.slug}`, hint: c.n ? `${c.n} sản phẩm` : 'Sắp có hàng', new_tab: 0, children: [], _icon: c.icon } as MenuItem)),
                  { id: 0, label: 'Tất cả sản phẩm', url: '/cua-hang', hint: 'Xem toàn bộ cửa hàng', new_tab: 0, children: [], _icon: 'layers' } as MenuItem,
                ] }
              : m0
            const mpath = (m.url.split(/[#?]/)[0] ?? '').replace(/\/$/, '')
            let active = m.url.startsWith('/') && mpath !== '' && (cur + '/').startsWith(mpath + '/')
            // Nhóm sáng lên khi đang ở một trang con của nó (bỏ qua link neo như /#video).
            if (m.children.some((c) => { const p = (c.url.split(/[#?]/)[0] ?? '').replace(/\/$/, ''); return p.startsWith('/') && (cur + '/').startsWith(p + '/') })) active = true
            if (m.kind === 'boards' && (cur.startsWith('/mach') || cur.startsWith('/firmware'))) active = true
            if (m.kind === 'shop' && (cur.startsWith('/cua-hang') || cur.startsWith('/san-pham'))) active = true
            const label = deemoji(m.label)
            if (m.children.length) {
              const isOpen = dd === m.id
              const fallback = m.kind === 'boards' ? 'board' : m.kind === 'shop' ? 'box' : 'book'
              return (
                <div key={m.id} className={`dd${m.kind === 'shop' ? ' dd-shop' : ''}${active ? ' active' : ''}${isOpen ? ' open' : ''}`}>
                  <button type="button" className="dd-btn" aria-expanded={isOpen} aria-haspopup="true"
                    onClick={(e) => { e.stopPropagation(); setDd(isOpen ? null : m.id) }}>
                    {label} <Icon name="chevron-down" />
                  </button>
                  <div className="dd-panel">
                    {m.children.map((c, i) => {
                      const sl = splitLabel(c.label)
                      const icon = (c._icon && resolveIcon(c._icon)) || sl.icon, text = sl.text
                      return (
                        <Anchor key={i} href={c.url} newTab={!!c.new_tab}>
                          <span className="dd-ico"><Icon name={icon || fallback} /></span>
                          <span><b>{text}</b>{c.hint && <small>{deemoji(c.hint)}</small>}</span>
                        </Anchor>
                      )
                    })}
                  </div>
                </div>
              )
            }
            return <Anchor key={m.id} className={`top${active ? ' active' : ''}`} href={m.url} newTab={!!m.new_tab}>{label}</Anchor>
          })}
          <Link className="btn btn-primary btn-block nav-cta-mobile" prefetch={false} href="/firmware"><Icon name="bolt" /> Nạp firmware</Link>
          <div className="menu-extra" aria-label="Tài khoản và cài đặt">
            <Link href="/tai-khoan"><Icon name="user" /> Tài khoản của tôi</Link>
            {shopOn && <Link href="/tra-cuu-don-hang"><Icon name="receipt" /> Tra cứu đơn hàng</Link>}
            <TourButton><Icon name="navigate" /> Chỉ đường cho người mới</TourButton>
            <ThemeToggle label />
          </div>
        </nav>
      </div></div>
    </header>
  )
}

/** Biểu tượng tài khoản + chấm đỏ khi có thông báo chưa đọc (cửa hàng duyệt cọc, gửi hàng…). */
function AccountLink({ active }: { active: boolean }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    const load = () => fetch('/api/account/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null))
      .then((m) => { if (live) setN(Number(m?.user?.unread) || 0) }).catch(() => {})
    load()
    const clear = () => setN(0)
    window.addEventListener('aihd-unread', clear)
    return () => { live = false; window.removeEventListener('aihd-unread', clear) }
  }, [])
  const label = n ? `Tài khoản của tôi — ${n} thông báo mới` : 'Tài khoản của tôi'
  return (
    <Link className={`icon-btn acct-btn${active ? ' active' : ''}`} href={n ? '/tai-khoan#thong-bao' : '/tai-khoan'} aria-label={label} title={label}>
      <Icon name="user" />{n > 0 && <span className="acct-dot" aria-hidden="true" />}
    </Link>
  )
}
