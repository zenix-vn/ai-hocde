'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ApiError, call } from '@/lib/client-api'
import { bankLabel, ctvState, monthLabel, pct, viDay, type CtvBankOpt, type CtvConf, type CtvReport } from '@/lib/ctv'
import { cleanPath, ctvPath } from '@/lib/ctv-link'
import { thumbOf } from '@/lib/img'
import { formatVnd } from '@/lib/text'
import { Icon } from './Icon'
import { RichText } from './RichText'

/* Trang /cong-tac-vien: giới thiệu + đăng ký, và bảng theo dõi của cộng tác viên đã duyệt. */

interface Info { name: string; phone: string; channel: string; bank: string; bank_account: string; bank_holder: string }
interface Me extends Info { code: string; status: 'pending' | 'active' | 'paused' | 'rejected'; rate: number; coupon: string }
interface Prod { id: number; slug: string; name: string; image: string; price: number; rate: number }
interface Data extends CtvConf { me: Me | null; prefill?: { name: string; phone: string }; banks: CtvBankOpt[]; report?: CtvReport; products?: Prod[] }

const LOGIN = '/api/account/login?next=/cong-tac-vien'

export default function Ctv({ conf }: { conf: CtvConf | null }) {
  const [d, setD] = useState<Data | null>(null)
  const [guest, setGuest] = useState(false)
  const [err, setErr] = useState('')
  const load = useCallback(() => call<Data>('/api/account/ctv').then((r) => { setD(r); setErr('') }).catch((e) => {
    if (e instanceof ApiError && e.status === 401) setGuest(true)
    else setErr((e as Error).message)
  }), [])
  useEffect(() => { load() }, [load])

  const me = d?.me
  const on = d?.on ?? conf?.on ?? false
  const dash = d && me && d.report
  return (
    <main id="main" className="acct ctv">
      <div className="page-head"><div className="wrap">
        <h1>Cộng tác viên <span>bán hàng</span></h1>
        {dash
          ? <p className="muted">Chào {me.name}. Hoa hồng của bạn: <b>{pct(me.rate)}</b> trên tiền hàng, sản phẩm có mức riêng thì tính theo mức đó.</p>
          : <p className="lead">{on && conf ? `Giới thiệu khách mua hàng, nhận hoa hồng ${pct(conf.rate)} trên tiền hàng.` : 'Chương trình hiện chưa nhận đăng ký mới.'}</p>}
      </div></div>
      <section className="tight"><div className="wrap">
        {err && <div className="callout warn" role="alert">{err}</div>}
        {!d && !guest && !err && <p className="muted">Đang tải…</p>}
        {dash ? <Dash d={d} me={me} reload={load} /> : (guest || d) && (
          <div className="acct-signin">
            <div className="card">
              {guest ? (on ? <>
                <h2>Đăng ký</h2>
                <p className="muted">Đăng nhập bằng Google để đăng ký, hoặc để xem hoa hồng nếu bạn đã là cộng tác viên.</p>
                <a className="btn btn-primary btn-block" href={LOGIN}><Icon name="user" /> Đăng nhập bằng Google</a>
              </> : <>
                <h2>Đã là cộng tác viên?</h2>
                <p className="muted">Đăng nhập để xem đơn hàng và hoa hồng của bạn.</p>
                <a className="btn btn-ghost btn-block" href={LOGIN}><Icon name="user" /> Đăng nhập bằng Google</a>
              </>) : d && (me?.status === 'pending'
                ? <><h2>Đang chờ duyệt</h2><p className="muted">Cửa hàng đã nhận đăng ký của bạn. Khi được duyệt, bạn sẽ thấy thông báo ở <Link href="/tai-khoan#thong-bao">trang cá nhân</Link>.</p></>
                : on ? <>
                  <h2>{me ? 'Gửi lại đăng ký' : 'Đăng ký'}</h2>
                  {me && <p className="muted">Đăng ký trước chưa được duyệt. Bạn bổ sung thông tin rồi gửi lại nhé.</p>}
                  <InfoForm init={me ?? { name: d.prefill?.name ?? '', phone: d.prefill?.phone ?? '', channel: '', bank: '', bank_account: '', bank_holder: '' }} banks={d.banks} submit="Gửi đăng ký" onDone={load} />
                </> : <><h2>Chưa mở đăng ký</h2><p className="muted">Bạn quay lại sau nhé.</p></>)}
            </div>
            {conf && <Terms c={conf} />}
          </div>
        )}
      </div></section>
    </main>
  )
}

function Terms({ c }: { c: CtvConf }) {
  return (
    <div>
      <ul className="acct-perks">
        <li><Icon name="send" /><div><b>Chia sẻ link của bạn</b><span>Link nào của ai.hocde.vn cũng dùng được: sản phẩm, bài hướng dẫn hay trang nạp firmware.</span></div></li>
        <li><Icon name="cart" /><div><b>Khách mua trong {c.cookie_days} ngày</b><span>Đơn đặt trên cùng trình duyệt được tính cho bạn. Nếu khách bấm link của nhiều người, link bấm sau cùng được tính.</span></div></li>
        <li><Icon name="banknote" /><div><b>Nhận hoa hồng qua ngân hàng</b><span>Hoa hồng tính trên tiền hàng sau giảm giá, không gồm phí ship. {c.hold_days > 0 ? `Sau khi đơn hoàn tất ${c.hold_days} ngày` : 'Khi đơn hoàn tất'} thì được trả{c.min_payout > 0 ? `, chuyển khoản khi đủ ${formatVnd(c.min_payout)}` : ''}.</span></div></li>
        <li><Icon name="info" /><div><b>Không tính hoa hồng khi</b><span>Đơn bị huỷ hoặc hoàn trả{c.self ? '' : ', hoặc bạn tự mua cho mình'}.</span></div></li>
      </ul>
      {c.terms && <RichText className="muted ctv-terms" html={c.terms} />}
    </div>
  )
}

function InfoForm({ init, banks, submit, onDone }: { init: Info; banks: CtvBankOpt[]; submit: string; onDone: () => void }) {
  const [f, setF] = useState<Info>({ name: init.name, phone: init.phone, channel: init.channel, bank: init.bank, bank_account: init.bank_account, bank_holder: init.bank_holder })
  const [other, setOther] = useState(!!init.bank && !banks.some((b) => b.value === init.bank))
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const set = (k: keyof Info) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  async function send(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg(null)
    try {
      await call('/api/account/ctv', { method: 'POST', headers: { 'X-Requested-With': 'aihd' }, json: f })
      setMsg({ ok: true, text: 'Đã lưu.' })
      onDone()
    } catch (ex) { setMsg({ ok: false, text: (ex as Error).message }) }
    setBusy(false)
  }
  return (
    <form className="form" onSubmit={send}>
      <label>Họ và tên<input type="text" required autoComplete="name" maxLength={80} value={f.name} onChange={set('name')} /></label>
      <label>Số điện thoại<input type="text" required inputMode="tel" autoComplete="tel" maxLength={20} value={f.phone} onChange={set('phone')} placeholder="09xxxxxxxx" /></label>
      <label>Bạn định giới thiệu ở đâu?<textarea rows={2} maxLength={500} value={f.channel} onChange={set('channel')} placeholder="Link Facebook, TikTok, YouTube, nhóm Zalo, lớp học…" /></label>
      <label>Ngân hàng nhận hoa hồng<small className="help"> (có thể điền sau)</small>
        <select value={other ? '*' : f.bank} onChange={(e) => { const o = e.target.value === '*'; setOther(o); setF({ ...f, bank: o ? '' : e.target.value }) }}>
          <option value="">Chọn ngân hàng</option>
          {banks.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
          <option value="*">Ngân hàng khác</option>
        </select>
      </label>
      {other && <label>Tên ngân hàng<input type="text" maxLength={60} value={f.bank} onChange={set('bank')} /></label>}
      {(f.bank || other) && <>
        <label>Số tài khoản<input type="text" inputMode="numeric" maxLength={30} value={f.bank_account} onChange={set('bank_account')} /></label>
        <label>Tên chủ tài khoản<input type="text" maxLength={80} value={f.bank_holder} onChange={set('bank_holder')} placeholder="NGUYEN VAN A" /></label>
      </>}
      {msg && <p className={`claim-msg ${msg.ok ? 'ok' : 'bad'}`} role={msg.ok ? 'status' : 'alert'}>{msg.text}</p>}
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang gửi…' : submit}</button>
    </form>
  )
}

function CopyBtn({ text, label = 'Sao chép link', primary }: { text: string; label?: string; primary?: boolean }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className={`btn btn-sm ${primary ? 'btn-primary' : 'btn-ghost'}`} onClick={() => navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 2000) }).catch(() => window.prompt('Sao chép link:', text))}>
      <Icon name={ok ? 'check' : 'copy'} /> {ok ? 'Đã sao chép' : label}
    </button>
  )
}

const TABS = [['link', 'Lấy link', 'send'], ['orders', 'Đơn hàng', 'receipt'], ['money', 'Doanh thu', 'banknote'], ['info', 'Tài khoản', 'user']] as const

function Dash({ d, me, reload }: { d: Data; me: Me; reload: () => void }) {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('link')
  const { stats: s, months, orders, payouts } = d.report!
  return (
    <>
      {me.status === 'paused' && <div className="callout warn">Tài khoản cộng tác viên đang tạm dừng: link của bạn không ghi nhận đơn mới. Hoa hồng đã có vẫn được giữ.</div>}
      {me.status === 'active' && !d.on && <div className="callout warn">Chương trình đang tạm dừng, đơn mới chưa được tính hoa hồng. Hoa hồng đã có vẫn được giữ.</div>}
      {!me.bank_account && <div className="callout">Bạn chưa điền tài khoản ngân hàng. <button type="button" className="linkish" onClick={() => setTab('info')}>Điền ngay</button> để cửa hàng chuyển hoa hồng.</div>}
      <dl className="ctv-kpis">
        <div className="card hi"><dt>Được trả</dt><dd>{formatVnd(Math.max(s.due, 0))}</dd><small>{s.due < 0 ? `Trừ ${formatVnd(-s.due)} vào lần sau vì có đơn bị huỷ` : d.min_payout > 0 && s.due < d.min_payout ? `Chuyển khoản khi đủ ${formatVnd(d.min_payout)}` : 'Chờ cửa hàng chuyển khoản'}</small></div>
        <div className="card"><dt>Đang chờ</dt><dd>{formatVnd(s.wait + s.hold)}</dd><small>Đơn đang giao hoặc trong thời gian giữ</small></div>
        <div className="card"><dt>Đã nhận</dt><dd>{formatVnd(s.paid)}</dd><small>{payouts.length} lần chuyển khoản</small></div>
        <div className="card"><dt>Doanh thu</dt><dd>{formatVnd(s.revenue)}</dd><small>{s.orders} đơn, {s.visits_30d} lượt mở link trong 30 ngày</small></div>
      </dl>
      <div className="acct-tabs" role="tablist">
        {TABS.map(([k, l, i]) => <button key={k} role="tab" type="button" aria-selected={tab === k} onClick={() => setTab(k)}><Icon name={i} /> {l}</button>)}
      </div>
      {tab === 'link' && <Links code={me.code} coupon={me.coupon} products={d.products ?? []} />}
      {tab === 'orders' && (orders.length === 0 ? <div className="card empty">Chưa có đơn nào. Gửi link cho khách để bắt đầu.</div> : (
        <div className="ord-list">
          {orders.map((o) => {
            const [l, k] = ctvState(o)
            return (
              <div key={o.code} className="card ctv-ord">
                <div className="ord-top"><b>{o.code}</b><span className="muted">{viDay(o.created_at)}</span><span className={`chip ${k === 'ok' ? 'st-done' : k === 'bad' ? 'st-cancelled' : 'st-wait'}`}>{l}</span></div>
                <p className="ord-items">{o.items}</p>
                <div className="ctv-money"><span>Doanh thu <b>{formatVnd(o.base)}</b></span><span>Hoa hồng <b className={o.state === 'void' ? 'void' : ''}>{formatVnd(o.commission)}</b></span></div>
              </div>
            )
          })}
        </div>
      ))}
      {tab === 'money' && (
        <div className="ctv-cols">
          <div>
            <h3>Theo tháng</h3>
            {months.length === 0 ? <p className="muted">Chưa có doanh thu.</p> : <div className="tbl-wrap"><table>
              <thead><tr><th>Tháng</th><th>Đơn</th><th>Doanh thu</th><th>Hoa hồng</th></tr></thead>
              <tbody>{months.map((m) => <tr key={m.month}><td>{monthLabel(m.month)}</td><td>{m.orders}</td><td>{formatVnd(m.revenue)}</td><td>{formatVnd(m.commission)}</td></tr>)}</tbody>
            </table></div>}
            <p className="muted fine">Không gồm đơn đã huỷ.</p>
          </div>
          <div>
            <h3>Đã chuyển khoản</h3>
            {payouts.length === 0 ? <p className="muted">Chưa có lần nào.</p> : <div className="tbl-wrap"><table>
              <thead><tr><th>Ngày</th><th>Số tiền</th><th>Ghi chú</th></tr></thead>
              <tbody>{payouts.map((p) => <tr key={p.id}><td>{viDay(p.created_at)}</td><td>{formatVnd(p.amount)}</td><td>{p.note}</td></tr>)}</tbody>
            </table></div>}
          </div>
        </div>
      )}
      {tab === 'info' && <div className="card ctv-info">
        {me.bank_account && <p className="muted">Hoa hồng chuyển về: <b>{bankLabel(me.bank)}</b>, {me.bank_account}, {me.bank_holder}</p>}
        <InfoForm init={me} banks={d.banks} submit="Lưu thông tin" onDone={reload} />
      </div>}
    </>
  )
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

function Links({ code, coupon, products }: { code: string; coupon: string; products: Prod[] }) {
  const origin = window.location.origin
  const [url, setUrl] = useState('')
  const [q, setQ] = useState('')
  const [all, setAll] = useState(false)
  // Link bất kỳ của site → gắn mã; trang ngoài thì báo.
  const made = useMemo(() => {
    if (!url.trim()) return `${origin}/?ctv=${code}`
    try {
      const u = new URL(/^https?:/.test(url.trim()) ? url.trim() : `${origin}/${url.trim().replace(/^(ai\.hocde\.vn)?\/*/, '')}`)
      if (u.host !== window.location.host && u.host !== 'ai.hocde.vn') return ''
      const path = cleanPath(u.pathname).replace(/\/$/, '')
      const p = products.find((x) => path === `/san-pham/${x.slug}`)
      if (p) { u.pathname = ctvPath(p.slug, p.id, code); u.searchParams.delete('ctv') } else u.searchParams.set('ctv', code)
      return u.toString()
    } catch { return '' }
  }, [url, code, origin, products])
  const s = fold(q.trim())
  const hit = products.filter((p) => !s || fold(p.name).includes(s))
  const shown = all || s ? hit : hit.slice(0, 12)
  return (
    <>
      <div className="card ctv-link">
        <h3>Mã cộng tác viên của bạn: {code}</h3>
        <p className="muted">Khi bạn đang đăng nhập, mở sản phẩm nào thì link trên thanh địa chỉ cũng tự kèm mã này. Chép link đó gửi cho khách là được.</p>
        <label>Dán link trang muốn chia sẻ<small className="help"> (để trống là trang chủ)</small>
          <input type="text" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://ai.hocde.vn/kien-thuc/…" />
        </label>
        {made ? <div className="ctv-out"><code>{made}</code><CopyBtn text={made} primary /></div> : <p className="claim-msg bad" role="alert">Chỉ dùng được link của ai.hocde.vn.</p>}
        {coupon && <div className="ctv-out"><span>Mã giảm giá của bạn: <code>{coupon}</code>. Khách nhập mã này thì đơn được tính cho bạn, không cần bấm link.</span><CopyBtn text={coupon} label="Sao chép mã" /></div>}
      </div>
      <div className="ctv-ph">
        <h3>Sản phẩm</h3>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" />
      </div>
      <ul className="ctv-prods">
        {shown.map((p) => (
          <li key={p.id} className="card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.image ? <img src={thumbOf(p.image)} alt="" width={64} height={64} loading="lazy" /> : <span className="ph"><Icon name="box" /></span>}
            <div><Link href={`/san-pham/${p.slug}`}>{p.name}</Link>
              <span className="muted">{formatVnd(p.price)}, hoa hồng {pct(p.rate)}: <b>{formatVnd(Math.floor((p.price * p.rate) / 10000))}</b></span></div>
            <CopyBtn text={`${origin}${ctvPath(p.slug, p.id, code)}`} />
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="muted">Không có sản phẩm phù hợp.</p>}
      {shown.length < hit.length && <button type="button" className="btn btn-ghost" onClick={() => setAll(true)}>Xem tất cả {hit.length} sản phẩm</button>}
    </>
  )
}
