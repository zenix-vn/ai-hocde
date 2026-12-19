'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import type { MenuItem } from '@/lib/api'
import { CartBadge } from './Cart'
import { Icon, LogoMark } from './Icon'
import ThemeToggle from './ThemeToggle'
import { safeUrl } from '@/lib/text'
import { deemoji, splitLabel } from '@/lib/icons'

export function Logo({ name }: { name: string }) {
  return <Link className="logo" href="/" aria-label={`${name} — trang chủ`}><LogoMark /><span>{name}</span></Link>
}

function Anchor({ href, newTab, className, children, onClick }: { href: string; newTab?: boolean; className?: string; children: React.ReactNode; onClick?: () => void }) {
  const h = safeUrl(href)
  if (/^https?:/i.test(h) || newTab) return <a className={className} href={h} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener' : undefined} onClick={onClick}>{children}</a>
  return <Link className={className} href={h} onClick={onClick}>{children}</Link>
}

export default function Header({ siteName, menu, shopOn }: { siteName: string; menu: MenuItem[]; shopOn: boolean }) {
  const path = usePathname() || '/'
  const cur = path.replace(/\/$/, '') || '/'
  const [open, setOpen] = useState(false)
  const [dd, setDd] = useState<number | null>(null)

  useEffect(() => { setOpen(false); setDd(null) }, [path])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDd(null); setOpen(false) } }
    const onClick = (e: MouseEvent) => { if (!(e.target as Element).closest('.dd')) setDd(null) }
    document.addEventListener('keydown', onKey); document.addEventListener('click', onClick)
    return () => { document.removeEventListener('keydown', onKey); document.removeEventListener('click', onClick) }
  }, [])

  return (
    <header className="topbar">
      <div className="wrap nav">
        <Logo name={siteName} />
        <nav id="mainmenu" className={`menu${open ? ' open' : ''}`} aria-label="Menu chính">
          {menu.map((m) => {
            const mpath = (m.url.split(/[#?]/)[0] ?? '').replace(/\/$/, '')
            let active = m.url.startsWith('/') && mpath !== '' && (cur + '/').startsWith(mpath + '/')
            if (m.kind === 'boards' && (cur.startsWith('/mach') || cur.startsWith('/firmware'))) active = true
            const label = deemoji(m.label)
            if (m.children.length) {
              const isOpen = dd === m.id
              const fallback = m.kind === 'boards' ? 'board' : 'book'
              return (
                <div key={m.id} className={`dd${active ? ' active' : ''}${isOpen ? ' open' : ''}`}>
                  <button type="button" className="dd-btn" aria-expanded={isOpen} aria-haspopup="true"
                    onClick={(e) => { e.stopPropagation(); setDd(isOpen ? null : m.id) }}>
                    {label} <Icon name="chevron-down" />
                  </button>
                  <div className="dd-panel">
                    {m.children.map((c, i) => {
                      const { icon, text } = splitLabel(c.label)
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
          <Link className="btn btn-primary btn-block nav-cta-mobile" href="/firmware"><Icon name="bolt" /> Nạp firmware</Link>
        </nav>
        <div className="nav-actions">
          <ThemeToggle />
          <Link className={`icon-btn${cur === '/tai-khoan' ? ' active' : ''}`} href="/tai-khoan" aria-label="Tài khoản của tôi" title="Tài khoản của tôi"><Icon name="user" /></Link>
          {shopOn && <CartBadge />}
          <Link className="btn btn-primary btn-sm nav-cta-desktop" href="/firmware"><Icon name="bolt" /> Nạp firmware</Link>
          <button className="icon-btn burger" type="button" aria-label={open ? 'Đóng menu' : 'Mở menu'} aria-expanded={open} aria-controls="mainmenu" onClick={() => setOpen(!open)}>
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  )
}
