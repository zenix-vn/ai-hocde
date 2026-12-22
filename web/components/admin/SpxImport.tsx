'use client'

// Nhập file báo cáo vận đơn tải từ spx.vn → gán mã vận đơn + cập nhật trạng thái giao hàng loạt.
// spx.vn chặn tra cứu tự động, nên trạng thái lấy từ cột "Trạng thái hiện tại" của file báo cáo.
import Link from 'next/link'
import { useMemo, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { Icon, useUi } from '@/components/admin/ui'

interface Ord { id: number; code: string; customer_name: string; total: number; status: string; tracking: string; created_at: string }
interface Row {
  tn: string; status: string; stage: '' | 'created' | 'shipping' | 'delivered'; warn?: string; fail?: string
  name: string; phone: string; ref?: string; created: string; delivered?: string; cod: number
  by?: 'tracking' | 'ref' | 'phone'; match: Ord | null; candidates: Ord[]
}

const BY: Record<string, string> = { tracking: 'cùng mã vận đơn', ref: 'theo mã đơn', phone: 'theo SĐT' }

/** Trạng thái đơn web sau khi áp dụng (giống server: không lùi trạng thái, không đụng đơn đã huỷ). */
function nextStatus(cur: string, stage: Row['stage']) {
  if (cur === 'cancelled') return cur
  if (stage === 'created' && cur === 'new') return 'confirmed'
  if (stage === 'shipping' && (cur === 'new' || cur === 'confirmed')) return 'shipping'
  if (stage === 'delivered') return 'done'
  return cur
}

export function SpxImportButton({ onDone }: { onDone: () => void }) {
  const { toast } = useUi()
  const file = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [busy, setBusy] = useState(false)

  async function upload(f: File) {
    setBusy(true)
    try {
      const fd = new FormData()
      fd.append('file', f)
      const r = await call<{ rows: Row[] }>('/api/admin/orders/spx-import', { method: 'POST', body: fd, admin: true })
      setRows(r.rows)
    } catch (e) { toast('warn', (e as Error).message) } finally {
      setBusy(false)
      if (file.current) file.current.value = ''
    }
  }

  return (
    <>
      <input ref={file} type="file" accept=".xlsx" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) upload(f) }} />
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => file.current?.click()}
        title="File báo cáo tải từ spx.vn: gán mã vận đơn và cập nhật trạng thái giao cho nhiều đơn">
        <Icon n="fw" />{busy ? 'Đang đọc file…' : 'Nhập báo cáo SPX'}
      </button>
      {rows && <SpxImportDialog rows={rows} onClose={() => setRows(null)} onDone={() => { setRows(null); onDone() }} />}
    </>
  )
}

function SpxImportDialog({ rows, onClose, onDone }: { rows: Row[]; onClose: () => void; onDone: () => void }) {
  const { toast } = useUi()
  // đơn được chọn cho mỗi dòng (theo mã vận đơn); 0 = bỏ qua
  const [pick, setPick] = useState<Record<string, number>>(() => Object.fromEntries(rows.map((r) => [r.tn, r.match?.id ?? 0])))
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(rows.map((r) => [r.tn, !!r.match && changes(r, r.match).length > 0])))
  const [tab, setTab] = useState<'all' | 'match' | 'choose' | 'none'>('all')
  const [saving, setSaving] = useState(false)

  const orderOf = (r: Row) => [r.match, ...r.candidates].find((o) => o && o.id === pick[r.tn]) ?? null
  const groups = useMemo(() => ({
    match: rows.filter((r) => r.match),
    choose: rows.filter((r) => !r.match && r.candidates.length),
    none: rows.filter((r) => !r.match && !r.candidates.length),
  }), [rows])
  const shown = tab === 'all' ? rows : groups[tab]
  const chosen = rows.filter((r) => on[r.tn] && pick[r.tn])

  async function apply() {
    setSaving(true)
    try {
      const r = await call<{ orders: number; tracking: number; status: number; skipped: string[] }>('/api/admin/orders/spx-apply', {
        method: 'POST', admin: true,
        json: { items: chosen.map((x) => ({ order_id: pick[x.tn], tracking: x.tn, status: x.status })) },
      })
      toast(r.skipped.length ? 'warn' : 'ok', `Đã cập nhật ${r.orders} đơn: ${r.tracking} mã vận đơn mới, ${r.status} đơn đổi trạng thái.${r.skipped.length ? ` ${r.skipped.join('; ')}` : ''}`)
      onDone()
    } catch (e) { toast('warn', (e as Error).message) } finally { setSaving(false) }
  }

  return (
    <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Nhập báo cáo SPX" onClick={(e) => { if (e.target === e.currentTarget && !saving) onClose() }}>
      <div className="adm-dialog spx-imp">
        <div className="adm-card-h">
          <h3>Nhập báo cáo SPX — {rows.length} vận đơn</h3>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onClose} disabled={saving}><Icon n="x" />Đóng</button>
        </div>
        <p className="hint" style={{ margin: 0 }}>
          Ghép với đơn trên web theo mã vận đơn đã lưu → mã đơn (cột “Mã khách hàng”) → SĐT người nhận. Xem lại rồi bấm cập nhật.
          Trạng thái chỉ tiến lên (không lùi), đơn đã huỷ chỉ được lưu mã vận đơn.
        </p>
        <div className="adm-seg" role="tablist" style={{ margin: 0 }}>
          {([['all', 'Tất cả', rows.length], ['match', 'Đã khớp', groups.match.length], ['choose', 'Cần chọn đơn', groups.choose.length], ['none', 'Không có trên web', groups.none.length]] as const).map(([k, l, n]) => (
            <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l} · {n}</button>
          ))}
        </div>
        <div className="tbl-wrap spx-imp-t">
          <table>
            <thead><tr><th /><th>Vận đơn SPX</th><th>Người nhận</th><th>Đơn trên web</th><th>Sẽ cập nhật</th></tr></thead>
            <tbody>
              {shown.map((r) => {
                const o = orderOf(r)
                const ch = o ? changes(r, o) : []
                return (
                  <tr key={r.tn} className={o ? '' : 'off'}>
                    <td><input type="checkbox" checked={!!on[r.tn] && !!o} disabled={!o} onChange={(e) => setOn({ ...on, [r.tn]: e.target.checked })} aria-label={`Cập nhật ${r.tn}`} /></td>
                    <td>
                      <code>{r.tn}</code>
                      <div><span className={`badge ${r.stage === 'delivered' ? 'done' : r.stage === 'shipping' ? 'shipping' : r.warn ? 'err' : ''}`}>{r.status || '—'}</span></div>
                      {(r.warn || r.fail) && <small className="spx-imp-w">{[r.warn, r.fail].filter(Boolean).join(' · ')}</small>}
                    </td>
                    <td>{r.name}<br /><small className="muted">{r.phone}{r.cod ? ` · COD ${formatVnd(r.cod)}` : ''}</small></td>
                    <td>
                      {r.candidates.length > 0 && !r.match ? (
                        <select value={pick[r.tn] ?? 0} onChange={(e) => { const v = Number(e.target.value); setPick({ ...pick, [r.tn]: v }); setOn({ ...on, [r.tn]: v > 0 }) }} aria-label={`Chọn đơn cho ${r.tn}`}>
                          <option value={0}>— Chọn đơn ({r.candidates.length} đơn cùng SĐT) —</option>
                          {r.candidates.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.customer_name} · {formatVnd(c.total)}</option>)}
                        </select>
                      ) : o ? (
                        <><Link href={`/admin/orders/${o.id}`} target="_blank"><b>{o.code}</b></Link> <small className="muted">{BY[r.by ?? ''] ?? ''}</small>
                          <br /><small className="muted">{o.customer_name} · {formatVnd(o.total)}</small></>
                      ) : <span className="muted">Không khớp đơn nào</span>}
                    </td>
                    <td>{o ? (ch.length ? ch.map((c, i) => <div key={i} className="spx-imp-c">{c}</div>) : <span className="muted">Không đổi</span>) : '—'}</td>
                  </tr>
                )
              })}
              {shown.length === 0 && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 20 }}>Không có dòng nào.</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="acts">
          <span className="muted">{chosen.length} đơn sẽ được cập nhật</span>
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={saving}>Huỷ</button>
          <button type="button" className="btn btn-primary" disabled={saving || !chosen.length} onClick={apply}><Icon n="save" />{saving ? 'Đang cập nhật…' : `Cập nhật ${chosen.length} đơn`}</button>
        </div>
      </div>
    </div>
  )
}

function changes(r: Row, o: Ord): string[] {
  const out: string[] = []
  if (o.tracking.toUpperCase() !== r.tn) out.push(o.tracking ? `Đổi mã vận đơn ${o.tracking} → ${r.tn}` : 'Gán mã vận đơn')
  const ns = nextStatus(o.status, r.stage)
  if (ns !== o.status) out.push(`${STATUS_LABEL[o.status] ?? o.status} → ${STATUS_LABEL[ns] ?? ns}`)
  if (!out.length && r.status) out.push(`Lưu trạng thái SPX: ${r.status}`)
  return out
}
