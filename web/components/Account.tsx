'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { Icon } from './Icon'
import VnAddress, { type VnAddr } from './VnAddress'

type User = { email: string; name: string; picture: string; unread?: number; ctv?: boolean }
type Me = { user: User | null; google: boolean; devices: boolean }
type Device = {
  id: string; name: string; state: string; online: boolean; last_seen: number; fw_version: string; board: string
  service: { slug: string; name: string }; mode: string; default_mode: string; modes: { value: string; label: string }[]
  plan: { name: string; daily_turns: number; monthly_turns: number; started: number; expires: number }
  usage: { today: number; month: number; total: number }
}
type Turn = { id: number; ts: number; user_text: string; reply_text: string }
type Order = {
  code: string; status: string; payment_method: string; payment_status: string; total: number; created_at: string
  items: { name: string; qty: number; price: number; firmware_id: number }[]; digital: boolean; entitled: boolean; link: string
  deposit?: number; deposit_status?: string; deposit_label?: string; spx_tracking?: string
}
type Notice = { id: number; kind: string; title: string; body: string; link: string; created_at: string; read_at: string; code: string }
type Profile = { name: string; email: string; phone: string; ship_name: string; address: string; ward: string; province: string; province_code: number; ward_code: number }

/** Tab ↔ hash trên URL (thông báo dẫn về #don-hang, #thong-bao…). */
type Tab = 'orders' | 'notices' | 'ship' | 'devices'
const HASH: Record<Tab, string> = { orders: 'don-hang', notices: 'thong-bao', ship: 'giao-hang', devices: 'thiet-bi' }
const tabOf = (h: string) => (Object.keys(HASH) as Tab[]).find((t) => `#${HASH[t]}` === h)

const W = { 'X-Requested-With': 'aihd' }
const post = <T,>(path: string, json?: unknown) => call<T>(path, { method: 'POST', headers: W, json: json ?? {} })

const ERRORS: Record<string, string> = {
  google_off: 'Đăng nhập Google đang tạm tắt.',
  cancelled: 'Bạn đã huỷ đăng nhập Google.',
  state: 'Phiên đăng nhập đã hết hạn, vui lòng thử lại.',
  google: 'Google không xác nhận được tài khoản, vui lòng thử lại.',
  throttled: 'Bạn thử quá nhiều lần, vui lòng đợi vài phút.',
}

const STATE: Record<string, { label: string; tone: string }> = {
  online: { label: 'Đang kết nối', tone: 'ok' },
  offline: { label: 'Ngoại tuyến', tone: 'idle' },
  blocked: { label: 'Đã bị khoá', tone: 'bad' },
  'service-off': { label: 'Dịch vụ tạm dừng', tone: 'warn' },
  expired: { label: 'Gói đã hết hạn', tone: 'bad' },
  limit: { label: 'Hết lượt hôm nay', tone: 'warn' },
}

function ago(ts: number) {
  if (!ts) return 'chưa kết nối'
  const s = Math.max(0, Date.now() / 1000 - ts)
  if (s < 60) return 'vừa xong'
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} ngày trước`
  return day(ts)
}
const day = (ts: number) => new Date(ts * 1000).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
const time = (ts: number) => new Date(ts * 1000).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

/* ---------------------------------------------------------------- */

export default function Account() {
  const sp = useSearchParams()
  const [me, setMe] = useState<Me | null>(null)
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<Tab>('orders')

  useEffect(() => {
    call<Me>('/api/account/me').then((m) => {
      setMe(m)
      // chưa chọn tab qua link: có thông báo mới thì mở Thông báo trước
      if (!tabOf(location.hash) && m.user?.unread) setTab('notices')
    }).catch((e) => setErr((e as Error).message))
    const e = sp.get('error')
    if (e) {
      setErr(ERRORS[e] ?? 'Đăng nhập không thành công, vui lòng thử lại.')
      history.replaceState(null, '', '/tai-khoan')
    }
    const t = tabOf(location.hash)
    if (t) setTab(t)
  }, [sp])
  useEffect(() => {
    const on = () => { const t = tabOf(location.hash); if (t) setTab(t) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const pick = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${HASH[t]}`) }
  const unread = me?.user?.unread ?? 0
  const seen = useCallback(() => {
    setMe((m) => (m?.user ? { ...m, user: { ...m.user, unread: 0 } } : m))
    window.dispatchEvent(new Event('aihd-unread'))
  }, [])

  async function logout() {
    await post('/api/account/logout').catch(() => null)
    setMe((m) => (m ? { ...m, user: null } : m))
  }

  if (!me) {
    return (
      <main id="main"><div className="page-head"><div className="wrap">
        <h1>Tài khoản <span>của tôi</span></h1>
        {err ? <div className="callout warn" role="alert">{err}</div> : <p className="muted">Đang tải…</p>}
      </div></div></main>
    )
  }

  if (!me.user) return <SignIn google={me.google} err={err} />

  const u = me.user
  return (
    <main id="main" className="acct">
      <div className="page-head"><div className="wrap acct-head">
        <div className="acct-who">
          {u.picture
            // eslint-disable-next-line @next/next/no-img-element
            ? <img className="acct-ava" src={u.picture} alt="" width={56} height={56} referrerPolicy="no-referrer" />
            : <span className="acct-ava ph"><Icon name="user" /></span>}
          <div>
            <h1>{u.name ? <>Chào, <span>{u.name}</span></> : <>Tài khoản <span>của tôi</span></>}</h1>
            <p className="muted">{u.email}</p>
          </div>
        </div>
        <div className="acct-acts">
          {u.ctv && <Link className="btn btn-ghost btn-sm" href="/cong-tac-vien"><Icon name="banknote" /> Cộng tác viên</Link>}
          <button className="btn btn-ghost btn-sm" type="button" onClick={logout}><Icon name="arrow-right" /> Đăng xuất</button>
        </div>
      </div></div>

      <section className="tight"><div className="wrap">
        {err && <div className="callout warn" role="alert">{err}</div>}
        <div className="acct-tabs" role="tablist">
          <button role="tab" type="button" aria-selected={tab === 'orders'} onClick={() => pick('orders')}><Icon name="receipt" /> Đơn hàng</button>
          <button role="tab" type="button" aria-selected={tab === 'notices'} onClick={() => pick('notices')}><Icon name="bell" /> Thông báo{unread > 0 && <span className="tab-count" aria-label={`${unread} chưa đọc`}>{unread}</span>}</button>
          <button role="tab" type="button" aria-selected={tab === 'ship'} onClick={() => pick('ship')}><Icon name="truck" /> Giao hàng</button>
          <button role="tab" type="button" aria-selected={tab === 'devices'} onClick={() => pick('devices')}><Icon name="robot" /> Thiết bị</button>
        </div>
        {tab === 'devices' ? <Devices enabled={me.devices} /> : tab === 'notices' ? <><Notices onSeen={seen} /><Follows /></> : tab === 'ship' ? <Ship /> : <Orders />}
      </div></section>
    </main>
  )
}

function SignIn({ google, err }: { google: boolean; err: string }) {
  return (
    <main id="main" className="acct">
      <div className="page-head"><div className="wrap">
        <h1>Tài khoản <span>của tôi</span></h1>
        <p className="lead muted">Quản lý thiết bị AI kết nối máy chủ, xem lượt dùng, lịch sử trò chuyện và đơn hàng của bạn.</p>
      </div></div>
      <section className="tight"><div className="wrap acct-signin">
        <div className="card">
          {err && <div className="callout warn" role="alert">{err}</div>}
          <h2>Đăng nhập</h2>
          <p className="muted">Dùng tài khoản Google, không cần tạo mật khẩu mới.</p>
          {google
            ? <a className="btn btn-primary btn-block g-btn" href="/api/account/login"><GoogleMark /> Tiếp tục với Google</a>
            : <div className="callout warn">Đăng nhập Google đang tạm tắt, vui lòng quay lại sau.</div>}
          <p className="fine muted">Chúng tôi chỉ lấy email, tên và ảnh đại diện để nhận diện tài khoản.</p>
        </div>
        <ul className="acct-perks">
          <li><Icon name="robot" /><div><b>Kích hoạt thiết bị</b><span>Nhập mã 6 số hiện trên màn hình là dùng được ngay.</span></div></li>
          <li><Icon name="calendar" /><div><b>Gói cước &amp; lượt dùng</b><span>Biết còn bao nhiêu lượt hôm nay, gói hết hạn khi nào.</span></div></li>
          <li><Icon name="mic" /><div><b>Lịch sử hội thoại</b><span>Xem lại thiết bị đã nghe và trả lời gì.</span></div></li>
          <li><Icon name="download" /><div><b>Đơn hàng &amp; firmware</b><span>Tải lại firmware đã mua bất cứ lúc nào.</span></div></li>
          <li><Icon name="bell" /><div><b>Báo bản mới</b><span>Theo dõi firmware bạn dùng, có bản mới là thấy thông báo.</span></div></li>
        </ul>
      </div></section>
    </main>
  )
}

function GoogleMark() {
  return (
    <svg className="g-mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  )
}

/* ---------------- Thiết bị ---------------- */

/** Giải thích "liên kết thiết bị" dùng khi nào — người mua linh kiện thường không biết phần này để làm gì. */
function DevIntro({ compact }: { compact?: boolean }) {
  const body = (
    <>
      <div className="dev-when">
        <div><b><Icon name="check-circle" /> Cần liên kết khi</b>
          <p>Bạn có <b>robot / trợ lý AI giọng nói</b> (mạch ESP32 có micro, loa) đã nạp firmware AI từ ai.hocde.vn — loại thiết bị trò chuyện qua máy chủ AI của chúng tôi.</p></div>
        <div><b><Icon name="info" /> Không cần nếu</b>
          <p>Bạn chỉ mua linh kiện, mạch, hoặc dùng firmware không có trợ lý AI (VD: HUD dẫn đường). Phần đơn hàng, thông báo vẫn dùng bình thường.</p></div>
      </div>
      <ol className="dev-steps">
        <li><b>Bật thiết bị</b> sau khi nạp firmware, kết nối WiFi.</li>
        <li>Thiết bị <b>hiện trên màn hình hoặc đọc to mã 6 số</b>.</li>
        <li>Nhập mã vào ô <b>Thêm thiết bị</b> bên cạnh → thiết bị thuộc tài khoản này.</li>
      </ol>
      <p className="muted small">Liên kết xong bạn có thể: xem gói &amp; số lượt dùng còn lại, đổi tên và chế độ trò chuyện, xem lại lịch sử hội thoại (phụ huynh theo dõi bé hỏi gì), gỡ thiết bị khi tặng/bán lại.</p>
    </>
  )
  if (compact) return <details className="card dev-intro"><summary><Icon name="help" /> Liên kết thiết bị dùng để làm gì?</summary>{body}</details>
  return (
    <div className="card dev-intro">
      <h3><Icon name="robot" /> Chưa có thiết bị nào được liên kết</h3>
      {body}
    </div>
  )
}

function Devices({ enabled }: { enabled: boolean }) {
  const [list, setList] = useState<Device[] | null>(null)
  const [err, setErr] = useState('')
  const [hist, setHist] = useState<Device | null>(null)

  const load = useCallback(() => {
    call<{ devices: Device[] }>('/api/account/devices').then((r) => { setList(r.devices ?? []); setErr('') }).catch((e) => setErr((e as Error).message))
  }, [])
  useEffect(() => {
    if (!enabled) return
    load()
    const t = setInterval(() => { if (document.visibilityState === 'visible') load() }, 30000)
    return () => clearInterval(t)
  }, [enabled, load])

  if (!enabled) return <div className="callout warn">Tính năng quản lý thiết bị đang được bảo trì, vui lòng quay lại sau.</div>

  return (
    <div className="acct-grid">
      <div className="dev-list">
        {err && <div className="callout warn" role="alert">{err}</div>}
        {!list && !err && <p className="muted">Đang tải thiết bị…</p>}
        {list && list.length === 0 && <DevIntro />}
        {list && list.length > 0 && <DevIntro compact />}
        {list?.map((d) => <DeviceCard key={d.id} d={d} onChange={load} onHistory={() => setHist(d)} />)}
      </div>
      <aside className="dev-side">
        <Claim onDone={load} />
        <div className="card dev-help">
          <h3>Chưa có thiết bị?</h3>
          <p className="muted">Chọn mạch và nạp firmware trợ lý AI ngay trên trình duyệt, không cần cài phần mềm. Nạp xong, bật lên là thấy mã 6 số để liên kết.</p>
          <Link className="btn btn-ghost btn-sm" href="/firmware"><Icon name="bolt" /> Nạp firmware</Link>
        </div>
      </aside>
      {hist && <History d={hist} onClose={() => setHist(null)} />}
    </div>
  )
}

function Claim({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      await post('/api/account/devices/claim', { code })
      setMsg({ ok: true, text: 'Đã kích hoạt! Thiết bị sẽ sẵn sàng sau vài giây.' })
      setCode('')
      onDone()
    } catch (er) { setMsg({ ok: false, text: (er as Error).message }) }
    setBusy(false)
  }
  return (
    <form className="card claim" onSubmit={submit}>
      <h3><Icon name="plus" /> Thêm thiết bị</h3>
      <p className="muted">Nhập <b>mã 6 số</b> mà robot / trợ lý AI hiện trên màn hình hoặc đọc to khi bật lên. Chỉ dành cho thiết bị đã nạp firmware AI.</p>
      <label className="sr-only" htmlFor="claim-code">Mã kích hoạt</label>
      <input id="claim-code" className="otp" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="000000"
        value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
      <button className="btn btn-primary btn-block" disabled={busy || code.length !== 6}>{busy ? 'Đang kích hoạt…' : 'Kích hoạt'}</button>
      {msg && <p className={`claim-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</p>}
    </form>
  )
}

function Meter({ label, used, max }: { label: string; used: number; max: number }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0
  return (
    <div className="meter">
      <div className="meter-top"><span>{label}</span><b>{used}{max ? <small> / {max}</small> : <small> lượt</small>}</b></div>
      {max
        ? <div className={`meter-bar${pct >= 100 ? ' full' : pct >= 80 ? ' hi' : ''}`} role="progressbar" aria-valuenow={used} aria-valuemin={0} aria-valuemax={max} aria-label={label}><i style={{ width: `${pct}%` }} /></div>
        : <div className="meter-free">Không giới hạn</div>}
    </div>
  )
}

function DeviceCard({ d, onChange, onHistory }: { d: Device; onChange: () => void; onHistory: () => void }) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(d.name)
  const [mode, setMode] = useState(d.mode)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => { if (!editing) setName(d.name) }, [d.name, editing])
  useEffect(() => { setMode(d.mode) }, [d.mode])

  const st = STATE[d.state] ?? STATE.offline
  const title = d.name || d.service.name || 'Thiết bị'
  const daysLeft = d.plan.expires ? Math.ceil((d.plan.expires - Date.now() / 1000) / 86400) : null
  const defLabel = d.modes.find((m) => m.value === d.default_mode)?.label

  async function save(body: { name?: string; mode?: string }) {
    setBusy(true); setErr('')
    try { await post(`/api/account/devices/${encodeURIComponent(d.id)}`, body); onChange(); return true }
    catch (e) { setErr((e as Error).message); return false }
    finally { setBusy(false) }
  }
  async function release() {
    if (!confirm(`Gỡ "${title}" khỏi tài khoản?\n\nThiết bị vẫn hoạt động nhưng bạn sẽ không xem được lượt dùng và lịch sử của nó nữa.`)) return
    setBusy(true)
    try { await post(`/api/account/devices/${encodeURIComponent(d.id)}/release`); onChange() }
    catch (e) { setErr((e as Error).message); setBusy(false) }
  }

  return (
    <article className="card dev">
      <header className="dev-top">
        <span className={`dev-ico tone-${st.tone}`}><Icon name="robot" /></span>
        <div className="dev-title">
          {editing ? (
            <form className="dev-rename" onSubmit={async (e) => { e.preventDefault(); if (await save({ name })) setEditing(false) }}>
              <input type="text" value={name} maxLength={60} autoFocus aria-label="Tên thiết bị" placeholder={d.service.name || 'Tên thiết bị'} onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Escape') setEditing(false) }} />
              <button className="btn btn-primary btn-sm" disabled={busy}>Lưu</button>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(false)}>Huỷ</button>
            </form>
          ) : (
            <h3>{title} <button type="button" className="linkish" onClick={() => setEditing(true)}>Đổi tên</button></h3>
          )}
          <p className="dev-meta">
            <span className={`dot tone-${st.tone}`} />{st.label}
            {d.state !== 'online' && <> · {ago(d.last_seen)}</>}
          </p>
        </div>
      </header>

      <dl className="dev-facts">
        {d.service.name && <div><dt>Dịch vụ</dt><dd>{d.service.name}</dd></div>}
        {d.board && <div><dt>Mạch</dt><dd>{d.board}</dd></div>}
        {d.fw_version && <div><dt>Firmware</dt><dd>v{d.fw_version}</dd></div>}
        <div><dt>Mã máy</dt><dd className="mono">{d.id}</dd></div>
      </dl>

      <div className="dev-plan">
        <div className="dev-plan-head">
          <div><small>Gói cước</small><b>{d.plan.name || 'Mặc định'}</b></div>
          <div className={`expires${daysLeft !== null && daysLeft <= 7 ? ' soon' : ''}`}>
            {daysLeft === null ? 'Không thời hạn' : daysLeft <= 0 ? `Hết hạn ${day(d.plan.expires)}` : <>Còn {daysLeft} ngày<small>đến {day(d.plan.expires)}</small></>}
          </div>
        </div>
        <Meter label="Hôm nay" used={d.usage.today} max={d.plan.daily_turns} />
        <Meter label="Tháng này" used={d.usage.month} max={d.plan.monthly_turns} />
        <p className="fine muted">Tổng cộng {d.usage.total.toLocaleString('vi-VN')} lượt hỏi đáp.</p>
      </div>

      {d.modes.length > 1 && (
        <div className="dev-mode">
          <span>Chế độ</span>
          <div className="seg" role="radiogroup" aria-label="Chế độ trò chuyện">
            <button type="button" role="radio" aria-checked={mode === ''} disabled={busy} onClick={() => { setMode(''); save({ mode: '' }) }}>
              Mặc định{defLabel ? <small> ({defLabel})</small> : null}
            </button>
            {d.modes.map((m) => (
              <button key={m.value} type="button" role="radio" aria-checked={mode === m.value} disabled={busy}
                onClick={() => { setMode(m.value); save({ mode: m.value }) }}>{m.label}</button>
            ))}
          </div>
        </div>
      )}

      {err && <p className="claim-msg bad" role="alert">{err}</p>}

      <footer className="dev-actions">
        <button className="btn btn-ghost btn-sm" type="button" onClick={onHistory}><Icon name="mic" /> Lịch sử hội thoại</button>
        <button className="btn-text danger" type="button" onClick={release} disabled={busy}><Icon name="trash" /> Gỡ khỏi tài khoản</button>
      </footer>
    </article>
  )
}

function History({ d, onClose }: { d: Device; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [turns, setTurns] = useState<Turn[]>([])
  const [more, setMore] = useState(true)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const load = useCallback(async (before?: number) => {
    setBusy(true)
    try {
      const r = await call<{ turns: Turn[] }>(`/api/account/devices/${encodeURIComponent(d.id)}/turns${before ? `?before=${before}` : ''}`)
      setTurns((t) => (before ? [...t, ...r.turns] : r.turns))
      setMore(r.turns.length >= 30)
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }, [d.id])

  useEffect(() => { ref.current?.showModal(); load() }, [load])

  return (
    <dialog ref={ref} className="hist" onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close() }}>
      <div className="hist-in">
        <header>
          <div><small>Lịch sử hội thoại</small><h3>{d.name || d.service.name || 'Thiết bị'}</h3></div>
          <button className="icon-btn" type="button" aria-label="Đóng" onClick={() => ref.current?.close()}><Icon name="close" /></button>
        </header>
        <div className="hist-body">
          {err && <div className="callout warn">{err}</div>}
          {!busy && !err && turns.length === 0 && <p className="muted hist-empty">Chưa có cuộc trò chuyện nào.</p>}
          {turns.map((t) => (
            <div className="turn" key={t.id}>
              <time>{time(t.ts)}</time>
              <p className="bubble me">{t.user_text}</p>
              {t.reply_text && <p className="bubble bot">{t.reply_text}</p>}
            </div>
          ))}
          {busy && <p className="muted hist-empty">Đang tải…</p>}
          {!busy && more && turns.length > 0 && (
            <button className="btn btn-ghost btn-sm hist-more" type="button" onClick={() => load(turns[turns.length - 1].id)}>Xem cũ hơn</button>
          )}
        </div>
      </div>
    </dialog>
  )
}

/* ---------------- Đơn hàng ---------------- */

function Orders() {
  const [list, setList] = useState<Order[] | null>(null)
  const [err, setErr] = useState('')
  const [open, setOpen] = useState(false)
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(() => {
    call<{ orders: Order[] }>('/api/account/orders').then((r) => setList(r.orders ?? [])).catch((e) => setErr((e as Error).message))
  }, [])
  useEffect(load, [load])

  async function link(e: React.FormEvent) {
    e.preventDefault(); setMsg(null)
    try {
      await post('/api/account/orders/link', { code, phone })
      setMsg({ ok: true, text: 'Đã thêm đơn vào tài khoản.' }); setCode(''); setPhone(''); load()
    } catch (er) { setMsg({ ok: false, text: (er as Error).message }) }
  }

  const fw = list?.filter((o) => o.entitled) ?? []

  return (
    <div className="acct-grid">
      <div>
        {err && <div className="callout warn" role="alert">{err}</div>}
        {!list && !err && <p className="muted">Đang tải đơn hàng…</p>}
        {list && list.length === 0 && (
          <div className="card empty dev-empty">
            <Icon name="receipt" size={40} />
            <p><b>Chưa có đơn hàng nào.</b><br />Đơn bạn đặt khi đã đăng nhập sẽ tự hiện ở đây. Đơn đặt trước đó có thể thêm bằng mã đơn + số điện thoại.</p>
            <Link className="btn btn-ghost btn-sm" href="/cua-hang">Xem cửa hàng</Link>
          </div>
        )}
        <div className="ord-list">
          {list?.map((o) => (
            <Link className="card ord" key={o.code} href={o.link}>
              <div className="ord-top">
                <b className="mono">{o.code}</b>
                <span className={`chip st-${o.status}`}>{STATUS_LABEL[o.status] ?? o.status}</span>
                {o.entitled && <span className="chip st-fw"><Icon name="download" /> Firmware sẵn sàng tải</span>}
                {o.digital && !o.entitled && o.status !== 'cancelled' && <span className="chip st-wait">Chờ xác nhận thanh toán</span>}
                {!!o.deposit && o.status !== 'cancelled' && <span className={`chip ${o.deposit_status === 'paid' ? 'st-done' : 'st-wait'}`}>{o.deposit_status === 'paid' ? 'Đã nhận cọc' : o.deposit_status === 'claimed' ? 'Chờ xác nhận cọc' : `Cần chuyển cọc ${formatVnd(o.deposit)}`}</span>}
                {o.spx_tracking && o.status !== 'cancelled' && <span className="chip"><Icon name="truck" /> {o.spx_tracking}</span>}
              </div>
              <p className="ord-items">{o.items.map((it) => `${it.name}${it.qty > 1 ? ` ×${it.qty}` : ''}`).join(', ')}</p>
              <div className="ord-foot">
                <span className="muted">{new Date(o.created_at).toLocaleDateString('vi-VN')}</span>
                <b>{o.total ? formatVnd(o.total) : 'Miễn phí'}</b>
                <Icon name="chevron-right" />
              </div>
            </Link>
          ))}
        </div>
      </div>
      <aside className="dev-side">
        {fw.length > 0 && (
          <div className="card dev-help">
            <h3><Icon name="download" /> Firmware đã nhận</h3>
            <ul className="fw-got">
              {fw.flatMap((o) => o.items.filter((it) => it.firmware_id).map((it, i) => (
                <li key={`${o.code}-${i}`}><Link href={o.link}>{it.name}</Link></li>
              )))}
            </ul>
          </div>
        )}
        <div className="card">
          {!open ? (
            <>
              <h3>Đơn đặt trước đây?</h3>
              <p className="muted">Thêm đơn bạn đặt khi chưa đăng nhập để theo dõi và tải lại firmware.</p>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => setOpen(true)}><Icon name="plus" /> Thêm đơn cũ</button>
            </>
          ) : (
            <form className="form" onSubmit={link}>
              <h3>Thêm đơn cũ</h3>
              <label>Mã đơn hàng<input type="text" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="AH261212ABCDE" /></label>
              <label>Số điện thoại đặt hàng<input type="text" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
              <button className="btn btn-primary btn-sm">Thêm vào tài khoản</button>
              {msg && <p className={`claim-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</p>}
            </form>
          )}
        </div>
      </aside>
    </div>
  )
}

/* ---------------- Thông báo ---------------- */

const when = (iso: string) => {
  const d = new Date(iso)
  return isNaN(+d) ? '' : ago(Math.floor(+d / 1000))
}
const NOTICE_ICON: Record<string, string> = { deposit_paid: 'check-circle', deposit_missing: 'alert', status_shipping: 'truck', status_done: 'check-circle', status_cancelled: 'close', review_reply: 'chat', fw_update: 'bolt' }

function Notices({ onSeen }: { onSeen: () => void }) {
  const [list, setList] = useState<Notice[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    call<{ items: Notice[] }>('/api/account/notifications').then((r) => {
      const items = r.items ?? []
      setList(items)
      // mở tab = đã xem: đánh dấu đã đọc ở server, vẫn tô sáng các thông báo mới trong lần xem này
      if (items.some((n) => !n.read_at)) post('/api/account/notifications/read').then(onSeen).catch(() => {})
    }).catch((e) => setErr((e as Error).message))
  }, [onSeen])

  if (err) return <div className="callout warn" role="alert">{err}</div>
  if (!list) return <p className="muted">Đang tải thông báo…</p>
  if (!list.length) return (
    <div className="card empty dev-empty">
      <Icon name="bell" size={40} />
      <p><b>Chưa có thông báo nào.</b><br />Khi cửa hàng xác nhận tiền cọc, xác nhận đơn, gửi hàng, hoặc firmware bạn theo dõi có bản mới, bạn sẽ thấy ở đây.</p>
    </div>
  )
  return (
    <ul className="ntf-list">
      {list.map((n) => (
        <li key={n.id} className={`card ntf k-${n.kind}${n.read_at ? '' : ' unread'}`}>
          <span className="ntf-ico"><Icon name={NOTICE_ICON[n.kind] ?? 'bell'} /></span>
          <div className="ntf-main">
            {n.link && (n.kind === 'review_reply' || n.kind === 'fw_update') ? <Link className="ntf-link" href={n.link}><b>{n.title}</b></Link> : <b>{n.title}</b>}
            {n.body && <p>{n.body}</p>}
            <span className="muted small">{when(n.created_at)}{n.code && <> · đơn <span className="mono">{n.code}</span></>}</span>
          </div>
          {!n.read_at && <span className="ntf-dot" aria-label="Mới" />}
        </li>
      ))}
    </ul>
  )
}

/** Firmware đang theo dõi (bật ở trang mạch sau khi nạp/tải); bỏ theo dõi tại đây. */
function Follows() {
  const [list, setList] = useState<{ id: number; name: string; version: string; slug: string; board: string; board_name: string }[]>([])
  const [err, setErr] = useState('')
  useEffect(() => {
    call<{ items: typeof list | null }>('/api/account/follows').then((r) => setList(r.items ?? [])).catch((e) => setErr((e as Error).message))
  }, [])
  async function off(id: number) {
    try { await call('/api/account/follows', { method: 'POST', headers: W, json: { firmware_id: id, on: false } }); setList((l) => l.filter((f) => f.id !== id)) }
    catch (e) { setErr((e as Error).message) }
  }
  if (!list.length && !err) return null
  return (
    <div className="card" style={{ marginTop: 18 }}>
      <h3>Firmware đang theo dõi</h3>
      {err && <div className="callout warn" role="alert">{err}</div>}
      <table><tbody>
        {list.map((f) => (
          <tr key={f.id}>
            <td><Link href={`/mach/${f.board}?fw=${f.slug}`}>{f.name}</Link><br /><span className="muted small">{f.board_name}{f.version && ` · v${f.version}`}</span></td>
            <td style={{ textAlign: 'right' }}><button type="button" className="btn btn-ghost btn-sm" onClick={() => off(f.id)}>Bỏ theo dõi</button></td>
          </tr>
        ))}
      </tbody></table>
    </div>
  )
}

/* ---------------- Thông tin giao hàng ---------------- */

function Ship() {
  const [p, setP] = useState<Profile | null>(null)
  const [f, setF] = useState({ ship_name: '', phone: '', address: '', province: '', ward: '', province_code: 0, ward_code: 0 })
  const [bad, setBad] = useState<'province' | 'ward' | ''>('')
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    call<Profile>('/api/account/profile').then((r) => {
      setP(r)
      setF({ ship_name: r.ship_name || r.name || '', phone: r.phone || '', address: r.address || '', province: r.province || '', ward: r.ward || '', province_code: Number(r.province_code) || 0, ward_code: Number(r.ward_code) || 0 })
    })
      .catch((e) => setErr((e as Error).message))
  }, [])

  async function save(e: React.FormEvent) {
    e.preventDefault(); setMsg(null)
    // địa chỉ: để trống hết = không lưu; đã nhập thì phải đủ tỉnh + phường/xã + số nhà
    const any = f.address.trim() || f.province_code || f.ward_code
    if (any && (!f.province_code || !f.ward_code)) {
      const which = !f.province_code ? 'province' : 'ward'
      setBad(which); setMsg({ ok: false, text: which === 'province' ? 'Vui lòng chọn tỉnh / thành phố.' : 'Vui lòng chọn phường / xã.' })
      return
    }
    setBusy(true)
    try {
      await call('/api/account/profile', { method: 'PUT', headers: W, json: f })
      setMsg({ ok: true, text: 'Đã lưu. Lần đặt hàng sau sẽ tự điền.' }); setBad('')
    } catch (er) { setMsg({ ok: false, text: (er as Error).message }) }
    setBusy(false)
  }
  const clearAddr = () => { setF((o) => ({ ...o, address: '', province: '', ward: '', province_code: 0, ward_code: 0 })); setBad(''); setMsg(null) }

  if (err) return <div className="callout warn" role="alert">{err}</div>
  if (!p) return <p className="muted">Đang tải…</p>
  const hasAddr = !!(f.address || f.province_code)
  return (
    <div className="acct-grid">
      <form className="card form" onSubmit={save}>
        <h3>Người nhận</h3>
        <label>Họ và tên<input type="text" autoComplete="name" value={f.ship_name} onChange={(e) => setF({ ...f, ship_name: e.target.value })} maxLength={80} /></label>
        <label>Số điện thoại<input type="text" inputMode="tel" autoComplete="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="09xxxxxxxx" maxLength={20} /></label>
        <label>Email<input type="text" value={p.email} readOnly disabled /></label>
        <div className="ship-head">
          <h3>Địa chỉ nhận hàng</h3>
          {hasAddr && <button type="button" className="linkbtn danger" onClick={clearAddr}><Icon name="trash" /> Xoá địa chỉ</button>}
        </div>
        <VnAddress key={p.email} invalid={bad} value={{ province_code: f.province_code, ward_code: f.ward_code, province: f.province, ward: f.ward }}
          onChange={(v: VnAddr) => { setF((o) => ({ ...o, ...v })); if (bad && (bad === 'province' ? v.province_code : v.ward_code)) { setBad(''); setMsg(null) } }} />
        <label>Số nhà, tên đường (hoặc thôn, xóm, ấp)<input type="text" autoComplete="address-line1" value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="VD: 12 Nguyễn Trãi" maxLength={250} /></label>
        <p className="addr-note">Địa chỉ theo đơn vị hành chính mới (2 cấp, từ 01/07/2025): không cần ghi quận/huyện.</p>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thông tin'}</button>
        {msg && <p className={`claim-msg ${msg.ok ? 'ok' : 'bad'}`} role="status">{msg.text}</p>}
      </form>
      <aside className="dev-side">
        <div className="card dev-help">
          <h3><Icon name="info" /> Dùng để làm gì?</h3>
          <p className="muted">Thông tin này tự điền vào trang đặt hàng. Khi bạn đặt hàng lúc đang đăng nhập, địa chỉ của đơn đó cũng được lưu lại ở đây.</p>
          <Link className="btn btn-ghost btn-sm" href="/cua-hang"><Icon name="cart" /> Vào cửa hàng</Link>
        </div>
      </aside>
    </div>
  )
}
