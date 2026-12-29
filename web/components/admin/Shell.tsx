'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { ADMIN_FLAG, setAdminFlag } from '@/lib/admin-flag'
import { LogoMark, LogoText } from '../Icon'
import { Icon, UiProvider } from './ui'

export function Flash({ kind, children }: { kind: 'ok' | 'warn'; children: React.ReactNode }) {
  return <div className={`callout${kind === 'warn' ? ' warn' : ''}`} role={kind === 'warn' ? 'alert' : 'status'}>{children}</div>
}

const ERRORS: Record<string, string> = {
  not_admin: 'Tài khoản Google này chưa được cấp quyền quản trị.',
  google_off: 'Đăng nhập Google chưa được cấu hình.',
  state: 'Phiên đăng nhập hết hạn, hãy thử lại.',
  cancelled: 'Bạn đã huỷ đăng nhập Google.',
  throttled: 'Thử quá nhiều lần. Thử lại sau 15 phút.',
  google: 'Không xác minh được với Google, hãy thử lại.',
}

type Item = { href: string; label: string; icon: string; badge?: 'orders' | 'reviews' | 'ctv' }
const NAV: { group: string; items: Item[] }[] = [
  { group: '', items: [{ href: '/admin', label: 'Tổng quan', icon: 'home' }, { href: '/admin/insights', label: 'Thống kê hành vi', icon: 'chart' }, { href: '/admin/thong-ke', label: 'Google Analytics', icon: 'globe' }] },
  { group: 'Bán hàng', items: [
    { href: '/admin/orders', label: 'Đơn hàng', icon: 'cart', badge: 'orders' },
    { href: '/admin/users', label: 'Người dùng', icon: 'user' },
    { href: '/admin/cong-tac-vien', label: 'Cộng tác viên', icon: 'money', badge: 'ctv' },
    { href: '/admin/products', label: 'Sản phẩm', icon: 'box' },
    { href: '/admin/branding', label: 'Branding Studio', icon: 'star' },
    { href: '/admin/taobao', label: 'Nhập hàng Taobao', icon: 'cart' },
    { href: '/admin/shopee', label: 'Xuất sang Shopee', icon: 'ext' },
    { href: '/admin/categories', label: 'Danh mục', icon: 'tag' },
    { href: '/admin/coupons', label: 'Mã giảm giá', icon: 'money' },
    { href: '/admin/gifts', label: 'Quà tặng', icon: 'gift' },
    { href: '/admin/popups', label: 'Popup khuyến mãi', icon: 'popup' },
    { href: '/admin/reviews', label: 'Đánh giá & bình luận', icon: 'chat', badge: 'reviews' },
  ] },
  { group: 'Nội dung', items: [
    { href: '/admin/boards', label: 'Mạch', icon: 'chip' },
    { href: '/admin/firmwares', label: 'Firmware', icon: 'fw' },
    { href: '/admin/pages', label: 'Trang & hướng dẫn', icon: 'page' },
    { href: '/admin/menu', label: 'Menu', icon: 'menu' },
  ] },
  { group: 'Kiến thức', items: [
    { href: '/admin/articles', label: 'Bài kiến thức', icon: 'page' },
    { href: '/admin/parts', label: 'Thư viện linh kiện', icon: 'chip' },
    { href: '/admin/builds', label: 'Công thức build', icon: 'box' },
    { href: '/admin/lessons', label: 'Bài học lập trình', icon: 'fw' },
  ] },
  { group: 'Hệ thống', items: [
    { href: '/admin/tro-ly-ai', label: 'Trợ lý AI', icon: 'bot' },
    { href: '/admin/settings', label: 'Cài đặt', icon: 'gear' },
    { href: '/admin/password', label: 'Mật khẩu', icon: 'key' },
  ] },
]
const ALL = NAV.flatMap((g) => g.items)

function GoogleG() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 7l7.2 5.6c4.3-4 6.8-9.9 6.8-17.1z" />
      <path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z" />
      <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.2-5.6c-2 1.4-4.6 2.2-8.7 2.2-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  )
}

function Login({ opts, err, onDone, framed }: { opts: { google: boolean; password: boolean }; err: string; onDone: () => void; framed?: boolean }) {
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState(err)
  const [busy, setBusy] = useState(false)
  useEffect(() => setMsg(err), [err])

  async function login(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg('')
    try {
      await call('/api/admin/login', { method: 'POST', json: { password: pw }, admin: true })
      setPw('')
      onDone()
    } catch (ex) {
      setMsg((ex as Error).message)
    }
    setBusy(false)
  }
  return (
    <div className="adm-login">
      <aside className="hero">
        <div className="adm-brand" style={{ padding: 0 }}><LogoMark /><span><LogoText /><small>Quản trị</small></span></div>
        <div>
          <h2>Quản lý cửa hàng và firmware<br />tại một nơi.</h2>
          <p>Theo dõi đơn hàng, cập nhật sản phẩm, phát hành firmware OTA cho thiết bị.</p>
          <ul><li>Đơn hàng &amp; tồn kho theo thời gian thực</li><li>Quản lý mạch, firmware và hướng dẫn</li><li>Đăng nhập an toàn bằng Google</li></ul>
        </div>
        <small style={{ color: 'var(--a-muted)' }}>© ai.hocde.vn</small>
      </aside>
      <section className="panel">
        <div className="box">
          <h1>Chào mừng trở lại</h1>
          <p>Đăng nhập để vào trang quản trị.</p>
          {msg && <div className="callout warn" role="alert">{msg}</div>}
          {opts.google && <a className="adm-gbtn" href="/api/admin/auth/google/start" target={framed ? '_blank' : undefined}><GoogleG />Đăng nhập bằng Google</a>}
          {opts.google && opts.password && <div className="adm-or">hoặc dùng mật khẩu</div>}
          {opts.password && (
            <form onSubmit={login} className="adm-form" style={{ display: 'grid', gap: 14 }}>
              <label>Mật khẩu
                <span className="pwrow">
                  <input type={show ? 'text' : 'password'} autoComplete="current-password" required autoFocus={!opts.google} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Nhập mật khẩu quản trị" />
                  <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}>{show ? 'Ẩn' : 'Hiện'}</button>
                </span>
              </label>
              <button className={`btn btn-block ${opts.google ? 'btn-ghost' : 'btn-primary'}`} disabled={busy}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</button>
            </form>
          )}
          <a className="back" href="/">← Về trang chủ</a>
        </div>
      </section>
    </div>
  )
}

export default function Shell({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<'loading' | 'out' | 'in'>('loading')
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(false)
  const [newOrders, setNewOrders] = useState(0)
  const [pendingRv, setPendingRv] = useState(0)
  const [pendingCtv, setPendingCtv] = useState(0)
  const [opts, setOpts] = useState<{ google: boolean; password: boolean }>({ google: false, password: true })
  const path = usePathname()
  const quick = path.startsWith('/admin/sua-nhanh/') // khung trong ngăn kéo “Sửa nhanh” của trang khách: không menu
  const [seen, setSeen] = useState(false) // đã từng vào được (hết phiên giữa chừng thì giữ nguyên form)

  useEffect(() => {
    const e = new URLSearchParams(location.search).get('error')
    if (e) setErr(ERRORS[e] ?? 'Đăng nhập Google không thành công.')
    call<typeof opts>('/api/admin/auth/options').then(setOpts).catch(() => {})
    const me = () => call('/api/admin/me', { admin: true }).then(() => setState('in')).catch(() => setState('out'))
    me()
    const out = () => { setAdminFlag(false); setState('out') }
    const other = (e: StorageEvent) => { if (e.key === ADMIN_FLAG && e.newValue) me() } // vừa đăng nhập ở tab khác
    window.addEventListener('admin-401', out)
    window.addEventListener('storage', other)
    return () => { window.removeEventListener('admin-401', out); window.removeEventListener('storage', other) }
  }, [])
  // Báo cho trang khách biết có thể hiện nút “Sửa nhanh” (components/QuickEdit.tsx).
  useEffect(() => { if (state === 'in') { setAdminFlag(true); setSeen(true) } }, [state])

  useEffect(() => { setOpen(false) }, [path])
  useEffect(() => {
    if (state !== 'in' || quick) return
    const count = () => { call<{ new_orders: number; pending_reviews?: number; pending_ctv?: number }>('/api/admin/dashboard', { admin: true }).then((d) => { setNewOrders(d.new_orders); setPendingRv(d.pending_reviews ?? 0); setPendingCtv(d.pending_ctv ?? 0) }).catch(() => {}) }
    count()
    window.addEventListener('aihd-orders', count) // danh sách đơn vừa đổi trạng thái
    return () => window.removeEventListener('aihd-orders', count)
  }, [state, path, quick])
  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [open])

  async function logout() {
    await call('/api/admin/logout', { method: 'POST', admin: true }).catch(() => {})
    setAdminFlag(false)
    setState('out')
  }

  if (state === 'loading') return <div className="adm-boot"><span className="adm-spin" role="status" aria-label="Đang tải" /></div>
  if (quick) return (
    <UiProvider>
      {state === 'out' && <Login framed opts={opts} err={err} onDone={() => { setErr(''); setState('in') }} />}
      {(state === 'in' || seen) && <div hidden={state === 'out'}>{children}</div>}
    </UiProvider>
  )
  if (state === 'out') return <Login opts={opts} err={err} onDone={() => { setErr(''); setState('in') }} />

  const isOn = (h: string) => (h === '/admin' ? path === '/admin' : path === h || path.startsWith(h + '/'))
  const cur = ALL.find((i) => isOn(i.href))
  return (
    <UiProvider>
      <div className={`adm-app${open ? ' adm-open' : ''}`}>
        <aside className="adm-side" aria-label="Điều hướng quản trị">
          <Link className="adm-brand" href="/admin"><LogoMark /><span><LogoText /><small>Quản trị</small></span></Link>
          <nav>
            {NAV.map((g) => (
              <div key={g.group}>
                {g.group && <div className="adm-group">{g.group}</div>}
                {g.items.map((i) => (
                  <Link key={i.href} href={i.href} className={`adm-link${isOn(i.href) ? ' on' : ''}`} aria-current={isOn(i.href) ? 'page' : undefined}>
                    <Icon n={i.icon} />{i.label}
                    {i.badge === 'orders' && newOrders > 0 && <span className="cnt" aria-label={`${newOrders} đơn mới`}>{newOrders}</span>}
                    {i.badge === 'reviews' && pendingRv > 0 && <span className="cnt" aria-label={`${pendingRv} bài chờ duyệt`}>{pendingRv}</span>}
                    {i.badge === 'ctv' && pendingCtv > 0 && <span className="cnt" aria-label={`${pendingCtv} đăng ký chờ duyệt`}>{pendingCtv}</span>}
                  </Link>
                ))}
              </div>
            ))}
          </nav>
          <div className="adm-side-foot">
            <a className="adm-link" href="/" target="_blank" rel="noopener"><Icon n="ext" />Xem website</a>
            <button className="adm-link" onClick={logout} style={{ background: 'none', border: 0, font: 'inherit', cursor: 'pointer', width: '100%', textAlign: 'left' }}><Icon n="out" />Đăng xuất</button>
          </div>
        </aside>
        <div className="adm-scrim" onClick={() => setOpen(false)} />
        <div style={{ minWidth: 0 }}>
          <header className="adm-top">
            <button className="adm-menu-btn" onClick={() => setOpen(true)} aria-label="Mở menu"><Icon n="burger" /></button>
            <span className="crumb">{cur?.label ?? 'Quản trị'}</span>
            <span className="sp" />
            <a className="btn btn-ghost btn-sm" href="/" target="_blank" rel="noopener"><Icon n="ext" />Website</a>
          </header>
          <main className="adm-content">{children}</main>
        </div>
      </div>
    </UiProvider>
  )
}
