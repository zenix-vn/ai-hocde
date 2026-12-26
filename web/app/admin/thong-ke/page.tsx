'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

interface Cfg { measurement_id: string; property_id: string; sa_set: boolean; sa_email?: string; sa_project?: string; sa_error?: string; reports_ready: boolean }
interface Row { d: string[]; m: number[] }
interface Table { dims: string[]; mets: string[]; rows: Row[]; total?: number[] }
type Totals = Record<string, number>
interface Report {
  days: number; at: string; totals: { cur?: Totals; prev?: Totals }
  daily: Table; pages: Table; sources: Table; devices: Table; channels: Table; cities: Table; events: Table
}
interface Realtime { users: number; pages: Table; devices: Table; at: string }

const nf = (n: number) => Math.round(n).toLocaleString('vi-VN')
const pct = (n: number) => `${(n * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`
const dur = (s: number) => { const m = Math.floor(s / 60), r = Math.round(s % 60); return m ? `${m}p ${String(r).padStart(2, '0')}s` : `${r} giây` }
const ymd = (s: string) => `${s.slice(6, 8)}/${s.slice(4, 6)}`

const CHANNEL: Record<string, string> = {
  Direct: 'Truy cập trực tiếp', 'Organic Search': 'Tìm kiếm Google…', 'Organic Social': 'Mạng xã hội', Referral: 'Link từ trang khác',
  'Organic Video': 'Video (YouTube…)', 'Paid Search': 'Quảng cáo tìm kiếm', 'Paid Social': 'Quảng cáo mạng xã hội', Email: 'Email',
  Unassigned: 'Chưa xác định', 'Cross-network': 'Quảng cáo đa kênh', Display: 'Quảng cáo hiển thị', 'Organic Shopping': 'Mua sắm tự nhiên',
}
const DEVICE: Record<string, string> = { desktop: 'Máy tính', mobile: 'Điện thoại', tablet: 'Máy tính bảng', smart_tv: 'TV' }
const EVENT: Record<string, string> = {
  page_view: 'Xem trang', session_start: 'Bắt đầu phiên', first_visit: 'Lần đầu ghé', user_engagement: 'Có tương tác', scroll: 'Cuộn tới cuối trang',
  click: 'Bấm link ra ngoài', file_download: 'Tải file', view_item: 'Xem sản phẩm', add_to_cart: 'Thêm vào giỏ', begin_checkout: 'Vào trang thanh toán',
  purchase: 'Đặt hàng', ai_chat_open: 'Mở trợ lý AI', ai_chat_question: 'Hỏi trợ lý AI', view_search_results: 'Tìm kiếm trên site', form_start: 'Bắt đầu điền form', form_submit: 'Gửi form',
}
const FUNNEL: [string, string][] = [['view_item', 'Xem sản phẩm'], ['add_to_cart', 'Thêm vào giỏ'], ['begin_checkout', 'Vào thanh toán'], ['purchase', 'Đặt hàng']]
const KPIS: [string, string, (n: number) => string][] = [
  ['activeUsers', 'Người dùng', nf], ['newUsers', 'Người dùng mới', nf], ['sessions', 'Phiên truy cập', nf],
  ['screenPageViews', 'Lượt xem trang', nf], ['averageSessionDuration', 'Thời gian TB / phiên', dur], ['engagementRate', 'Tỷ lệ tương tác', pct],
]
const SERIES: [number, string][] = [[0, 'Người dùng'], [1, 'Phiên'], [2, 'Lượt xem trang']]

export default function Analytics() {
  const { toast, confirm } = useUi()
  const [cfg, setCfg] = useState<Cfg | null>(null)
  const [days, setDays] = useState(28)
  const [rep, setRep] = useState<Report | null>(null)
  const [repErr, setRepErr] = useState('')
  const [loading, setLoading] = useState(false)
  const [rt, setRt] = useState<Realtime | null>(null)
  const [setup, setSetup] = useState(false)

  const loadCfg = useCallback(() => call<Cfg>('/api/admin/analytics/config', { admin: true }).then((c) => { setCfg(c); if (!c.reports_ready) setSetup(true); return c }), [])
  const loadRep = useCallback((d: number, refresh = false) => {
    setLoading(true); setRepErr('')
    call<Report>(`/api/admin/analytics/report?days=${d}${refresh ? '&refresh=1' : ''}`, { admin: true })
      .then(setRep).catch((e) => { setRep(null); setRepErr(e.message) }).finally(() => setLoading(false))
  }, [])
  const loadRt = useCallback(() => { call<Realtime>('/api/admin/analytics/realtime', { admin: true }).then(setRt).catch(() => setRt(null)) }, [])

  useEffect(() => { loadCfg().catch((e) => toast('warn', e.message)) }, [loadCfg, toast])
  useEffect(() => { if (cfg?.reports_ready) loadRep(days) }, [cfg?.reports_ready, days, loadRep])
  useEffect(() => {
    if (!cfg?.reports_ready) return
    loadRt()
    const t = setInterval(() => { if (document.visibilityState === 'visible') loadRt() }, 60000)
    return () => clearInterval(t)
  }, [cfg?.reports_ready, loadRt])

  if (!cfg) return <><div className="adm-head"><h1>Thống kê truy cập</h1></div><Skeleton rows={4} /></>
  const gaLink = cfg.property_id ? `https://analytics.google.com/analytics/web/#/p${cfg.property_id}/reports/intelligenthome` : 'https://analytics.google.com/'

  return (
    <>
      <div className="adm-head">
        <h1>Thống kê truy cập</h1>
        {cfg.measurement_id ? <span className="badge on">Đang theo dõi {cfg.measurement_id}</span> : <span className="badge new">Chưa gắn mã theo dõi</span>}
        <span className="sp" />
        {cfg.reports_ready && (
          <div className="adm-seg ga-range" role="group" aria-label="Khoảng thời gian">
            {[7, 28, 90].map((d) => <button key={d} type="button" className={days === d ? 'on' : ''} aria-pressed={days === d} onClick={() => setDays(d)}>{d} ngày</button>)}
          </div>
        )}
        {cfg.reports_ready && <button type="button" className="btn btn-sm" disabled={loading} onClick={() => { loadRep(days, true); loadRt() }}><Icon n="refresh" />{loading ? 'Đang tải…' : 'Tải lại'}</button>}
        <a className="btn btn-ghost btn-sm" href={gaLink} target="_blank" rel="noreferrer">Mở Google Analytics <Icon n="ext" /></a>
        <button type="button" className="btn btn-ghost btn-sm" aria-expanded={setup} onClick={() => setSetup(!setup)}><Icon n="gear" />Kết nối</button>
      </div>

      {setup && <Setup cfg={cfg} onSaved={() => loadCfg().then((c) => { if (c.reports_ready) { setSetup(false); loadRep(days, true) } })} confirm={confirm} toast={toast} />}

      {cfg.reports_ready && repErr && <div className="card ga-err"><b><Icon n="alert" /> Chưa lấy được báo cáo</b><p>{repErr}</p></div>}
      {cfg.reports_ready && !rep && !repErr && <Skeleton rows={6} />}
      {rep && <ReportView rep={rep} rt={rt} />}
    </>
  )
}

/* ── kết nối ── */
function Setup({ cfg, onSaved, confirm, toast }: { cfg: Cfg; onSaved: () => void; confirm: ReturnType<typeof useUi>['confirm']; toast: ReturnType<typeof useUi>['toast'] }) {
  const [mid, setMid] = useState(cfg.measurement_id)
  const [pid, setPid] = useState(cfg.property_id)
  const [sa, setSa] = useState('')
  const [busy, setBusy] = useState(false)
  async function save(extra: Record<string, unknown> = {}) {
    setBusy(true)
    try {
      await call('/api/admin/analytics/config', { method: 'PUT', admin: true, json: { measurement_id: mid, property_id: pid, ...(sa.trim() ? { sa_json: sa } : {}), ...extra } })
      setSa(''); toast('ok', 'Đã lưu kết nối Google Analytics.'); onSaved()
    } catch (e) { toast('warn', (e as Error).message) } finally { setBusy(false) }
  }
  async function pickFile(f: File | undefined) { if (f) setSa(await f.text()) }
  return (
    <div className="adm-cols ga-setup">
      <div className="card adm-form">
        <h3>1. Gắn mã theo dõi lên site</h3>
        <ol className="ga-steps">
          <li>Vào <a href="https://analytics.google.com/" target="_blank" rel="noreferrer">analytics.google.com</a> → Quản trị → Tạo property (nếu chưa có) → <b>Luồng dữ liệu</b> → Web → nhập <code>ai.hocde.vn</code>.</li>
          <li>Chép <b>Mã đo lường</b> dạng <code>G-XXXXXXXXXX</code> dán vào đây rồi lưu. Site tự gắn mã và gửi thêm sự kiện bán hàng (xem sản phẩm, thêm giỏ, thanh toán, đặt hàng) và trợ lý AI.</li>
        </ol>
        <label>Measurement ID<input type="text" placeholder="G-XXXXXXXXXX" value={mid} onChange={(e) => setMid(e.target.value.toUpperCase())} /></label>
        <div className="ai-row"><button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => save()}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu mã theo dõi'}</button></div>
      </div>
      <div className="card adm-form">
        <h3>2. Xem báo cáo ngay trong admin</h3>
        <ol className="ga-steps">
          <li><a href="https://console.cloud.google.com/apis/library/analyticsdata.googleapis.com" target="_blank" rel="noreferrer">Google Cloud</a>: chọn/tạo project → bật <b>Google Analytics Data API</b>.</li>
          <li>IAM → <b>Service accounts</b> → tạo tài khoản (không cần cấp vai trò) → Keys → Add key → JSON → tải file về.</li>
          <li>GA → Quản trị → <b>Quản lý quyền truy cập property</b> → thêm email của service account, vai trò <b>Người xem</b>.</li>
          <li>GA → Quản trị → <b>Chi tiết property</b> → chép <b>Property ID</b> (dãy số).</li>
        </ol>
        <label>Property ID<input type="text" inputMode="numeric" placeholder="VD 412345678" value={pid} onChange={(e) => setPid(e.target.value.trim())} /></label>
        <label>File key service account (JSON)
          {cfg.sa_set && !sa && <span className="ga-sa">{cfg.sa_error ? <span className="hint warn">{cfg.sa_error}</span> : <>Đã lưu: <code>{cfg.sa_email}</code></>}</span>}
          <input type="file" accept="application/json,.json" onChange={(e) => pickFile(e.target.files?.[0])} />
          <small className="hint">{sa ? 'Đã đọc file — bấm Lưu để dùng.' : 'Key chỉ lưu trên máy chủ, chỉ dùng quyền đọc báo cáo; trang này không bao giờ hiện lại nội dung key.'}</small>
        </label>
        <div className="ai-row">
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => save()}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu kết nối'}</button>
          {cfg.sa_set && <button type="button" className="btn btn-sm btn-danger" onClick={async () => { if (await confirm({ title: 'Xoá key service account?', text: 'Báo cáo trong admin sẽ ngừng; mã theo dõi trên site vẫn chạy.', ok: 'Xoá key', danger: true })) save({ clear_sa: true }) }}><Icon n="trash" />Xoá key</button>}
        </div>
      </div>
    </div>
  )
}

/* ── báo cáo ── */
function ReportView({ rep, rt }: { rep: Report; rt: Realtime | null }) {
  const cur = rep.totals.cur ?? {}, prev = rep.totals.prev ?? {}
  const ev = Object.fromEntries(rep.events.rows.map((r) => [r.d[0], r.m[0]]))
  const funnelTop = ev[FUNNEL[0][0]] ?? 0
  const hasFunnel = FUNNEL.some(([k]) => (ev[k] ?? 0) > 0)
  const devTotal = rep.devices.rows.reduce((s, r) => s + r.m[0], 0)
  return (
    <>
      <div className="ga-top">
        <div className="card ga-rt">
          <div className="ga-rt-n"><span className="ga-live" aria-hidden="true" /><b>{rt ? nf(rt.users) : '–'}</b></div>
          <span className="ga-rt-l">người đang xem site<small>30 phút qua{rt && ` · cập nhật ${rt.at}`}</small></span>
          {rt && rt.pages.rows.length > 0 && (
            <ul className="ga-rt-pages">{rt.pages.rows.slice(0, 5).map((r) => <li key={r.d[0]}><span title={r.d[0]}>{r.d[0] || '(không tên)'}</span><b>{nf(r.m[0])}</b></li>)}</ul>
          )}
        </div>
        <div className="ga-kpis">
          {KPIS.map(([k, label, fmt]) => {
            const a = cur[k] ?? 0, b = prev[k] ?? 0
            const ch = b > 0 ? (a - b) / b : null
            return (
              <div key={k} className="ga-kpi">
                <span>{label}</span><b>{fmt(a)}</b>
                {ch === null ? <small className="flat">kỳ trước: chưa có</small>
                  : <small className={ch > 0.005 ? 'up' : ch < -0.005 ? 'down' : 'flat'}>{ch > 0.005 ? '▲' : ch < -0.005 ? '▼' : '–'} {pct(Math.abs(ch))} <i>so với {rep.days} ngày trước</i></small>}
              </div>
            )
          })}
        </div>
      </div>

      <Trend t={rep.daily} days={rep.days} />

      <div className="ga-grid">
        <Bars title="Trang được xem nhiều" t={rep.pages} label={(r) => r.d[0]} href={(r) => r.d[0]} unit="lượt xem" />
        <SourceCard channels={rep.channels} sources={rep.sources} />
        <div className="card ga-card">
          <h3>Thiết bị</h3>
          {rep.devices.rows.length === 0 ? <p className="hint">Chưa có dữ liệu.</p> : (
            <>
              <div className="ga-stack" role="img" aria-label={rep.devices.rows.map((r) => `${DEVICE[r.d[0]] ?? r.d[0]} ${pct(r.m[0] / devTotal)}`).join(', ')}>
                {rep.devices.rows.map((r, i) => <span key={r.d[0]} style={{ flexGrow: r.m[0], opacity: 1 - i * 0.28 }} title={`${DEVICE[r.d[0]] ?? r.d[0]}: ${pct(r.m[0] / devTotal)}`} />)}
              </div>
              <ul className="ga-legend">
                {rep.devices.rows.map((r, i) => <li key={r.d[0]}><i style={{ opacity: 1 - i * 0.28 }} />{DEVICE[r.d[0]] ?? r.d[0]}<b>{pct(r.m[0] / devTotal)}</b><span>{nf(r.m[0])} phiên</span></li>)}
              </ul>
            </>
          )}
        </div>
        <Bars title="Thành phố" t={rep.cities} label={(r) => (r.d[0] === '(not set)' ? 'Chưa xác định' : r.d[0])} unit="người dùng" />
        <div className="card ga-card">
          <h3>Phễu bán hàng</h3>
          {!hasFunnel ? <p className="hint">Chưa có sự kiện bán hàng trong kỳ này (sự kiện được gửi từ khi gắn mã theo dõi bản mới).</p> : (
            <ol className="ga-funnel">
              {FUNNEL.map(([k, label], i) => {
                const n = ev[k] ?? 0, prevN = i ? ev[FUNNEL[i - 1][0]] ?? 0 : 0
                return (
                  <li key={k}>
                    <span className="lb">{label}</span>
                    <span className="bar"><span style={{ width: `${funnelTop ? Math.max((n / funnelTop) * 100, n ? 2 : 0) : 0}%` }} /></span>
                    <b>{nf(n)}</b>
                    <small>{i > 0 && prevN > 0 ? `${pct(n / prevN)} từ bước trước` : ''}</small>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <Bars title="Sự kiện" t={rep.events} label={(r) => EVENT[r.d[0]] ? `${EVENT[r.d[0]]}` : r.d[0]} sub={(r) => r.d[0]} unit="lần" />
      </div>
      <p className="hint ga-foot">Số liệu từ Google Analytics 4 (có thể trễ vài giờ; số “đang xem” là thời gian thực). Lấy lúc {rep.at}, lưu tạm 10 phút.</p>
    </>
  )
}

function SourceCard({ channels, sources }: { channels: Table; sources: Table }) {
  const [tab, setTab] = useState<'ch' | 'src'>('ch')
  return (
    <div className="card ga-card">
      <div className="adm-card-h"><h3>Khách đến từ đâu</h3>
        <div className="adm-seg ga-tabs" role="group">
          <button type="button" className={tab === 'ch' ? 'on' : ''} aria-pressed={tab === 'ch'} onClick={() => setTab('ch')}>Kênh</button>
          <button type="button" className={tab === 'src' ? 'on' : ''} aria-pressed={tab === 'src'} onClick={() => setTab('src')}>Nguồn cụ thể</button>
        </div>
      </div>
      {tab === 'ch'
        ? <BarList t={channels} label={(r) => CHANNEL[r.d[0]] ?? r.d[0]} unit="phiên" />
        : <BarList t={sources} label={(r) => r.d[0].replace('(direct) / (none)', 'Trực tiếp').replace(' / organic', ' · tìm kiếm').replace(' / referral', ' · link')} unit="phiên" />}
    </div>
  )
}

function Bars(p: { title: string; t: Table; label: (r: Row) => string; href?: (r: Row) => string; sub?: (r: Row) => string; unit: string }) {
  return <div className="card ga-card"><h3>{p.title}</h3><BarList {...p} /></div>
}

function BarList({ t, label, href, sub, unit }: { t: Table; label: (r: Row) => string; href?: (r: Row) => string; sub?: (r: Row) => string; unit: string }) {
  if (t.rows.length === 0) return <p className="hint">Chưa có dữ liệu.</p>
  const max = Math.max(...t.rows.map((r) => r.m[0]), 1)
  return (
    <ul className="ga-bars">
      {t.rows.map((r, i) => {
        const l = label(r), s = sub?.(r)
        return (
          <li key={i} title={`${l}: ${nf(r.m[0])} ${unit}`}>
            <span className="lb">
              {href ? <a href={href(r)} target="_blank" rel="noreferrer">{l}</a> : l}
              {s && s !== l && <small>{s}</small>}
            </span>
            <b>{nf(r.m[0])}</b>
            <span className="bar" aria-hidden="true"><span style={{ width: `${Math.max((r.m[0] / max) * 100, 1.5)}%` }} /></span>
          </li>
        )
      })}
    </ul>
  )
}

/* ── biểu đồ theo ngày: 1 chuỗi, chọn chỉ số; rê chuột xem từng ngày; có dạng bảng ── */
function Trend({ t, days }: { t: Table; days: number }) {
  const [s, setS] = useState(0)
  const [hover, setHover] = useState<number | null>(null)
  const [asTable, setAsTable] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(800)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [asTable])
  // đủ mọi ngày (GA bỏ qua ngày không có dữ liệu)
  const pts = useMemo(() => {
    const m = new Map(t.rows.map((r) => [r.d[0], r.m]))
    const out: { d: string; v: number[] }[] = []
    const now = new Date()
    for (let i = days - 1; i >= 0; i--) {
      const x = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i)
      const k = `${x.getFullYear()}${String(x.getMonth() + 1).padStart(2, '0')}${String(x.getDate()).padStart(2, '0')}`
      out.push({ d: k, v: m.get(k) ?? [0, 0, 0] })
    }
    return out
  }, [t, days])
  const H = 240, padL = 44, padR = 12, padT = 14, padB = 28
  const vals = pts.map((p) => p.v[s] ?? 0)
  const rawMax = Math.max(...vals, 1)
  const step = niceStep(rawMax / 4)
  const yMax = Math.ceil(rawMax / step) * step
  const X = (i: number) => padL + (pts.length < 2 ? 0 : (i * (w - padL - padR)) / (pts.length - 1))
  const Y = (v: number) => padT + (1 - v / yMax) * (H - padT - padB)
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('')
  const area = `${line}L${X(vals.length - 1).toFixed(1)},${Y(0)}L${X(0).toFixed(1)},${Y(0)}Z`
  const every = Math.ceil(pts.length / Math.max(2, Math.floor((w - padL) / 70)))
  const total = vals.reduce((a, b) => a + b, 0)
  function move(e: React.PointerEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - r.left
    const i = Math.round(((x - padL) / (w - padL - padR)) * (pts.length - 1))
    setHover(Math.min(pts.length - 1, Math.max(0, i)))
  }
  return (
    <div className="card ga-card ga-trend">
      <div className="adm-card-h">
        <h3>{SERIES[s][1]} theo ngày <small className="hint">· tổng {nf(total)} trong {days} ngày</small></h3>
        <div className="ai-row">
          <div className="adm-seg ga-tabs" role="group" aria-label="Chỉ số">
            {SERIES.map(([i, l]) => <button key={i} type="button" className={s === i ? 'on' : ''} aria-pressed={s === i} onClick={() => setS(i)}>{l}</button>)}
          </div>
          <button type="button" className="linkish" onClick={() => setAsTable(!asTable)}>{asTable ? 'Xem biểu đồ' : 'Xem dạng bảng'}</button>
        </div>
      </div>
      {asTable ? (
        <div className="ga-table"><table className="adm-table">
          <thead><tr><th>Ngày</th>{SERIES.map(([i, l]) => <th key={i} className="num">{l}</th>)}</tr></thead>
          <tbody>{[...pts].reverse().map((p) => <tr key={p.d}><td>{ymd(p.d)}</td>{SERIES.map(([i]) => <td key={i} className="num">{nf(p.v[i] ?? 0)}</td>)}</tr>)}</tbody>
        </table></div>
      ) : (
        <div className="ga-chart" ref={box}>
          <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} role="img" aria-label={`${SERIES[s][1]} theo ngày, ${days} ngày gần nhất, tổng ${nf(total)}`}
            onPointerMove={move} onPointerLeave={() => setHover(null)}>
            {[0, 1, 2, 3, 4].map((k) => {
              const v = (yMax / 4) * k
              return <g key={k}><line x1={padL} x2={w - padR} y1={Y(v)} y2={Y(v)} className="grid" /><text x={padL - 8} y={Y(v) + 4} textAnchor="end" className="ax">{nf(v)}</text></g>
            })}
            {pts.map((p, i) => (i % every === 0 || i === pts.length - 1) && <text key={p.d} x={X(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'} className="ax">{ymd(p.d)}</text>)}
            <path d={area} className="area" />
            <path d={line} className="ln" />
            {hover !== null && <>
              <line x1={X(hover)} x2={X(hover)} y1={padT} y2={Y(0)} className="cross" />
              <circle cx={X(hover)} cy={Y(vals[hover])} r={5} className="dot" />
            </>}
          </svg>
          {hover !== null && (
            <div className="ga-tip" style={{ left: Math.min(Math.max(X(hover), 90), w - 90), top: Math.max(Y(vals[hover]) - 12, 0) }}>
              <b>{ymd(pts[hover].d)}</b>
              {SERIES.map(([i, l]) => <span key={i} className={i === s ? 'on' : ''}>{l}: <b>{nf(pts[hover].v[i] ?? 0)}</b></span>)}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function niceStep(x: number) {
  if (x <= 1) return 1
  const p = Math.pow(10, Math.floor(Math.log10(x)))
  const f = x / p
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p
}
