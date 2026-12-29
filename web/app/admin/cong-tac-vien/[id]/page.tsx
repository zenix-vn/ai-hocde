'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { bankLabel, CTV_STATUS, ctvState, monthLabel, parsePct, pct, pctInput, viDay, type CtvBankOpt, type CtvConf, type CtvReport } from '@/lib/ctv'
import { formatVnd } from '@/lib/text'
import { vietqrUrl } from '@/lib/vietqr'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import { Ava } from '@/components/admin/UserBits'

interface Ctv {
  id: number; user_id: number; code: string; status: string; name: string; phone: string; channel: string; bank: string; bank_account: string; bank_holder: string
  rate: number; coupon: string; admin_note: string; created_at: string; email: string; picture: string
}
interface Data extends CtvReport { ctv: Ctv; config: CtvConf; banks: CtvBankOpt[] }
const VIA: Record<string, string> = { link: 'Link', coupon: 'Mã giảm giá', self: 'Tự đặt', admin: 'Gán tay' }

export default function CtvDetail() {
  const { id } = useParams<{ id: string }>()
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const { toast, confirm } = useUi()
  const load = useCallback(() => { call<Data>(`/api/admin/ctv/${id}`, { admin: true }).then(setD).catch((e) => setErr((e as Error).message)) }, [id])
  useEffect(load, [load])

  if (!d) return err ? <Flash kind="warn">{err}</Flash> : <Skeleton />
  const c = d.ctv, s = d.stats

  async function setStatus(status: string, ok: string) {
    try { setD(await call<Data>(`/api/admin/ctv/${id}`, { method: 'PUT', json: { ...c, status }, admin: true })); toast('ok', ok) }
    catch (e) { toast('warn', (e as Error).message) }
  }
  async function undo(p: { id: number; amount: number }) {
    if (!(await confirm({ title: `Xoá lần trả ${formatVnd(p.amount)}?`, text: 'Số tiền này sẽ quay lại mục cần trả. Chỉ xoá khi bạn ghi nhầm.', ok: 'Xoá', danger: true }))) return
    try { await call(`/api/admin/ctv/payouts/${p.id}`, { method: 'DELETE', admin: true }); load(); toast('ok', 'Đã xoá.') }
    catch (e) { toast('warn', (e as Error).message) }
  }

  return (
    <>
      <Link className="adm-back" href="/admin/cong-tac-vien"><Icon n="back" />Cộng tác viên</Link>
      <div className="adm-head" style={{ marginTop: 8 }}>
        <Ava u={c as unknown as Record<string, string | number>} />
        <h1>{c.name}</h1>
        <span className={`badge ${CTV_STATUS[c.status]?.[1] ?? ''}`}>{CTV_STATUS[c.status]?.[0] ?? c.status}</span>
        <span className="sp" />
        {c.status === 'pending' && <button type="button" className="btn btn-ghost" onClick={async () => (await confirm({ title: 'Từ chối đăng ký này?', text: 'Người này sẽ nhận thông báo và có thể gửi lại.', ok: 'Từ chối', danger: true })) && setStatus('rejected', 'Đã từ chối.')}>Từ chối</button>}
        {(c.status === 'pending' || c.status === 'rejected') && <button type="button" className="btn btn-primary" onClick={() => setStatus('active', 'Đã duyệt và báo cho cộng tác viên.')}>Duyệt</button>}
        {c.status === 'active' && <button type="button" className="btn btn-ghost" onClick={async () => (await confirm({ title: 'Tạm dừng cộng tác viên này?', text: 'Link và mã giảm giá của họ không ghi nhận đơn mới. Hoa hồng đã có vẫn giữ.', ok: 'Tạm dừng' })) && setStatus('paused', 'Đã tạm dừng.')}>Tạm dừng</button>}
        {c.status === 'paused' && <button type="button" className="btn btn-primary" onClick={() => setStatus('active', 'Đã bật lại.')}>Bật lại</button>}
        <span className="sub">{[c.email, c.phone, `đăng ký ${viDay(c.created_at)}`].filter(Boolean).join(', ')}</span>
      </div>
      {c.channel && <p className="ctv-channel"><span className="muted">Giới thiệu ở:</span> {c.channel}</p>}

      <div className="in-kpis ctv-kpis">
        <div className="card in-kpi"><span className="in-kpi-l">Doanh thu</span><b>{formatVnd(s.revenue)}</b><span className="in-kpi-s">{s.orders} đơn, đã hoàn tất {formatVnd(s.revenue_done)}</span></div>
        <div className="card in-kpi"><span className="in-kpi-l">Cần trả</span><b>{formatVnd(s.due)}</b><span className="in-kpi-s">{s.due < 0 ? 'Đơn bị huỷ sau khi đã trả, trừ vào lần sau' : `Đủ điều kiện ${formatVnd(s.earned)}`}</span></div>
        <div className="card in-kpi"><span className="in-kpi-l">Sắp phải trả</span><b>{formatVnd(s.wait + s.hold)}</b><span className="in-kpi-s">Đơn đang giao hoặc đang giữ</span></div>
        <div className="card in-kpi"><span className="in-kpi-l">Đã trả</span><b>{formatVnd(s.paid)}</b><span className="in-kpi-s">{d.payouts.length} lần</span></div>
        <div className="card in-kpi"><span className="in-kpi-l">Lượt mở link</span><b>{s.visits.toLocaleString('vi-VN')}</b><span className="in-kpi-s">{s.visits_30d} trong 30 ngày</span></div>
      </div>

      <div className="cart-grid">
        <div className="ctv-main">
          <div className="card">
            <h3>Đơn hàng</h3>
            {d.orders.length === 0 ? <p className="muted">Chưa có đơn nào.</p> : <div className="tbl-wrap"><table className="adm-table">
              <thead><tr><th>Đơn</th><th>Sản phẩm</th><th>Doanh thu</th><th>Hoa hồng</th><th>Tình trạng</th></tr></thead>
              <tbody>{d.orders.map((o) => {
                const [l, k] = ctvState(o)
                return <tr key={o.code} className={o.state === 'void' ? 'off' : ''}>
                  <td><Link className="rowlink" href={`/admin/orders/${o.id}`}>{o.code}</Link><small className="us-sub">{viDay(o.created_at)}, {VIA[o.via] ?? o.via}</small></td>
                  <td className="od-items">{o.items}</td><td>{formatVnd(o.base)}</td><td>{formatVnd(o.commission)}</td>
                  <td><span className={`badge ${k === 'ok' ? 'done' : k === 'bad' ? 'cancelled' : 'new'}`}>{l}</span></td>
                </tr>
              })}</tbody>
            </table></div>}
            {d.orders.length >= 200 && <p className="muted small">Hiện 200 đơn gần nhất.</p>}
          </div>
          <div className="card">
            <h3>Doanh thu theo tháng</h3>
            {d.months.length === 0 ? <p className="muted">Chưa có.</p> : <div className="tbl-wrap"><table className="adm-table">
              <thead><tr><th>Tháng</th><th>Đơn</th><th>Doanh thu</th><th>Đã hoàn tất</th><th>Hoa hồng</th><th>Đơn huỷ</th></tr></thead>
              <tbody>{d.months.map((m) => <tr key={m.month}><td>{monthLabel(m.month)}</td><td>{m.orders}</td><td>{formatVnd(m.revenue)}</td><td>{formatVnd(m.revenue_done)}</td><td>{formatVnd(m.commission)}</td><td>{m.cancelled || '—'}</td></tr>)}</tbody>
            </table></div>}
          </div>
          <div className="card">
            <h3>Các lần đã trả</h3>
            {d.payouts.length === 0 ? <p className="muted">Chưa trả lần nào.</p> : <div className="tbl-wrap"><table className="adm-table">
              <thead><tr><th>Ngày</th><th>Số tiền</th><th>Ghi chú</th><th /></tr></thead>
              <tbody>{d.payouts.map((p) => <tr key={p.id}><td>{viDay(p.created_at)}</td><td>{formatVnd(p.amount)}</td><td>{p.note}</td><td style={{ textAlign: 'right' }}><button type="button" className="linkbtn danger" onClick={() => undo(p)}>Xoá</button></td></tr>)}</tbody>
            </table></div>}
          </div>
        </div>
        <aside className="ctv-side">
          <Payout key={`${s.due}|${c.bank_account}`} c={c} due={s.due} min={d.config.min_payout} onDone={setD} />
          <Profile key={JSON.stringify(c)} c={c} d={d} onDone={setD} />
        </aside>
      </div>
    </>
  )
}

function Payout({ c, due, min, onDone }: { c: Ctv; due: number; min: number; onDone: (d: Data) => void }) {
  const [amt, setAmt] = useState(due > 0 ? String(due) : '')
  const [note, setNote] = useState('')
  const [qr, setQr] = useState(false)
  const [busy, setBusy] = useState(false)
  const { toast, confirm } = useUi()
  const n = Number(amt.replace(/\D/g, '')) || 0
  if (due <= 0) return <div className="card"><h3>Trả hoa hồng</h3><p className="muted">Chưa có khoản nào cần trả.</p></div>
  const src = /^\d{6}$/.test(c.bank) ? vietqrUrl(c.bank, c.bank_account, c.bank_holder, n, `Hoa hong CTV ${c.code}`) : null
  async function pay() {
    if (!(await confirm({ title: `Đã chuyển ${formatVnd(n)} cho ${c.name}?`, text: 'Hệ thống chỉ ghi sổ và báo cho cộng tác viên, không tự chuyển tiền.', ok: 'Đã chuyển' }))) return
    setBusy(true)
    try { onDone(await call<Data>(`/api/admin/ctv/${c.id}/payouts`, { method: 'POST', json: { amount: n, note }, admin: true })); toast('ok', 'Đã ghi nhận và báo cho cộng tác viên.') }
    catch (e) { toast('warn', (e as Error).message) }
    setBusy(false)
  }
  return (
    <div className="card adm-form">
      <h3>Trả hoa hồng</h3>
      {due < min && <p className="muted small">Chưa đủ mức {formatVnd(min)}, bạn vẫn trả trước được.</p>}
      {c.bank_account ? <p>{bankLabel(c.bank)}<br /><b>{c.bank_account}</b><br />{c.bank_holder}</p> : <Flash kind="warn">Cộng tác viên chưa điền tài khoản ngân hàng.</Flash>}
      <label>Số tiền<input type="text" inputMode="numeric" value={amt && n.toLocaleString('vi-VN')} onChange={(e) => setAmt(e.target.value.replace(/\D/g, ''))} /></label>
      <label>Ghi chú<input type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Mã giao dịch, tháng…" /></label>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && (qr ? <img className="ctv-qr" src={src} alt={`Mã VietQR chuyển ${formatVnd(n)} cho ${c.bank_holder}`} /> : <button type="button" className="btn btn-ghost btn-sm" onClick={() => setQr(true)}>Hiện mã QR để quét</button>)}
      <button type="button" className="btn btn-primary" disabled={busy || n <= 0 || n > due} onClick={pay}>{n > due ? `Tối đa ${formatVnd(due)}` : 'Ghi nhận đã chuyển'}</button>
    </div>
  )
}

function Profile({ c, d, onDone }: { c: Ctv; d: Data; onDone: (d: Data) => void }) {
  const [f, setF] = useState({ ...c, pct: pctInput(c.rate) })
  const [other, setOther] = useState(!!c.bank && !d.banks.some((b) => b.value === c.bank))
  const [busy, setBusy] = useState(false)
  const { toast, confirm } = useUi()
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })
  async function save(e: React.FormEvent) {
    e.preventDefault()
    const rate = parsePct(f.pct)
    if (rate === null) return toast('warn', 'Hoa hồng từ 0 tới 50%.')
    if (f.code !== c.code && !(await confirm({ title: 'Đổi mã cộng tác viên?', text: `Các link đã chia sẻ với mã “${c.code}” sẽ không còn ghi nhận đơn.`, ok: 'Đổi mã' }))) return
    setBusy(true)
    try { onDone(await call<Data>(`/api/admin/ctv/${c.id}`, { method: 'PUT', json: { ...f, rate }, admin: true })); toast('ok', 'Đã lưu.') }
    catch (ex) { toast('warn', (ex as Error).message) }
    setBusy(false)
  }
  return (
    <form className="card adm-form" onSubmit={save}>
      <h3>Thiết lập</h3>
      <label>Hoa hồng riêng<span className="ctv-pct"><input type="text" inputMode="decimal" value={f.pct} placeholder={pctInput(d.config.rate)} onChange={set('pct')} />%</span><span className="help">Để trống thì theo mức chung {pct(d.config.rate)}. Sản phẩm có mức riêng thì vẫn theo sản phẩm. Áp dụng cho đơn mới.</span></label>
      <label>Mã cộng tác viên<input type="text" inputMode="numeric" value={f.code} maxLength={12} onChange={set('code')} /><span className="help">Dãy 5–12 chữ số, nằm trong link: ai.hocde.vn/san-pham/ten-san-pham-i.{f.code}.12</span></label>
      <label>Mã giảm giá của người này<input type="text" value={f.coupon} onChange={set('coupon')} placeholder="Không gắn" /><span className="help">Nhập mã đã tạo ở <Link href="/admin/coupons">Mã giảm giá</Link>. Đơn dùng mã này được tính cho họ dù khách không bấm link.</span></label>
      <label>Họ và tên<input type="text" value={f.name} maxLength={80} onChange={set('name')} /></label>
      <label>Số điện thoại<input type="text" inputMode="tel" value={f.phone} onChange={set('phone')} /></label>
      <label>Ngân hàng<select value={other ? '*' : f.bank} onChange={(e) => { const o = e.target.value === '*'; setOther(o); setF({ ...f, bank: o ? '' : e.target.value }) }}>
        <option value="">Chưa có</option>{d.banks.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}<option value="*">Ngân hàng khác</option></select></label>
      {other && <label>Tên ngân hàng<input type="text" value={f.bank} maxLength={60} onChange={set('bank')} /></label>}
      <label>Số tài khoản<input type="text" value={f.bank_account} onChange={set('bank_account')} /></label>
      <label>Tên chủ tài khoản<input type="text" value={f.bank_holder} onChange={set('bank_holder')} /></label>
      <label>Ghi chú nội bộ<textarea rows={2} value={f.admin_note} onChange={set('admin_note')} /></label>
      <button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button>
    </form>
  )
}
