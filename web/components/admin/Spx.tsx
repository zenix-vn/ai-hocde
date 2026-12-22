'use client'

// Giao hàng SPX (chưa có API): xuất file Excel đúng mẫu "Tạo nhiều đơn hàng" của SPX + đánh dấu tay trạng thái giao.
import { useState } from 'react'
import { call, ApiError } from '@/lib/client-api'
import { Flash } from '@/components/admin/Shell'
import { useUi } from '@/components/admin/ui'

export type SpxStage = 'created' | 'shipping' | 'delivered' | 'uncreated'
export interface SpxNote { code: string; msg: string }
export interface SpxReport { exported: number; rows: number; skipped: SpxNote[]; warnings: SpxNote[] }
interface SpxFields { status: string; spx_exported_at: string; spx_created_at: string; spx_tracking: string; spx_status?: string; spx_status_at?: string }

const vnTime = (s: string) => new Date(s).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })

function decodeReport(h: string | null): SpxReport {
  const empty = { exported: 0, rows: 0, skipped: [], warnings: [] }
  if (!h) return empty
  try {
    const bin = atob(h)
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
  } catch { return empty }
}

/** Gọi server dựng file .xlsx theo mẫu SPX rồi tải về máy. */
export async function exportSpx(ids: number[]): Promise<SpxReport> {
  let res: Response
  try {
    res = await fetch('/api/admin/orders/spx-export', {
      method: 'POST', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'aihd' },
      body: JSON.stringify({ ids }),
    })
  } catch { throw new ApiError('Không kết nối được máy chủ, vui lòng thử lại.', 0) }
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('admin-401'))
    const d = (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null
    throw new ApiError(d?.error ?? `Lỗi ${res.status}`, res.status)
  }
  const report = decodeReport(res.headers.get('X-Spx-Report'))
  const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'spx-don-hang.xlsx'
  const url = URL.createObjectURL(await res.blob())
  const a = document.createElement('a')
  a.href = url; a.download = name
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  return report
}

export function markSpx(ids: number[], stage: SpxStage) {
  return call<{ changed: number; skipped: string[]; label: string }>('/api/admin/orders/spx-mark', { method: 'POST', json: { ids, stage }, admin: true })
}

/** Nhãn nhỏ dưới mã đơn trong danh sách. */
export function SpxBadge({ o }: { o: SpxFields }) {
  if (o.status === 'cancelled') return null
  if (o.spx_created_at) {
    return <><br /><span className="badge spx on" title={`Đánh dấu đã tạo đơn SPX lúc ${vnTime(o.spx_created_at)}${o.spx_status_at ? ` · trạng thái cập nhật ${vnTime(o.spx_status_at)}` : ''}`}>SPX{o.spx_tracking ? ` · ${o.spx_tracking}` : ' ✓'}</span>
      {o.spx_status && <><br /><small className="muted spx-st">{o.spx_status}</small></>}</>
  }
  if (o.spx_exported_at) return <><br /><span className="badge spx" title={`Xuất file lúc ${vnTime(o.spx_exported_at)}`}>Đã xuất file SPX</span></>
  return null
}

/** Kết quả sau khi xuất file: hướng dẫn tải lên + các đơn cần kiểm tra. */
export function SpxReportBox({ r, onClose }: { r: SpxReport; onClose: () => void }) {
  const warnBy = new Map<string, string[]>()
  for (const w of r.warnings) warnBy.set(w.code, [...(warnBy.get(w.code) ?? []), w.msg])
  return (
    <div className="spx-report">
      <Flash kind={r.warnings.length || r.skipped.length ? 'warn' : 'ok'}>
        <button className="spx-report-x" onClick={onClose} aria-label="Đóng">×</button>
        <b>Đã xuất {r.exported} đơn ({r.rows} dòng) ra file Excel theo mẫu SPX.</b>{' '}
        Tải file lên <a href="https://spx.vn" target="_blank" rel="noreferrer">spx.vn</a> → <b>Tạo đơn</b> → <b>Tạo nhiều đơn hàng</b> → <b>Chọn tệp</b>.
        Tạo xong, tick các đơn và bấm <b>Đánh dấu: Đã tạo đơn SPX</b>.
        {warnBy.size > 0 && (
          <>
            <div className="spx-report-h">Cần xem lại trước khi tải lên:</div>
            <ul>{[...warnBy].map(([code, ms]) => <li key={code}><b>{code}</b>: {ms.join(' · ')}</li>)}</ul>
          </>
        )}
        {r.skipped.length > 0 && (
          <>
            <div className="spx-report-h">Không đưa vào file:</div>
            <ul>{r.skipped.map((s) => <li key={s.code}><b>{s.code}</b>: {s.msg}</li>)}</ul>
          </>
        )}
      </Flash>
    </div>
  )
}

/** Khối "Giao hàng SPX" trong trang chi tiết đơn. */
export function SpxPanel({ id, o, trackUrl, onChange }: { id: string; o: SpxFields & { code: string | number }; trackUrl: string; onChange: () => void }) {
  const { toast } = useUi()
  const [tracking, setTracking] = useState(o.spx_tracking ?? '')
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<SpxReport | null>(null)
  const run = async (f: () => Promise<unknown>) => {
    setBusy(true)
    try { await f() } catch (e) { toast('warn', (e as Error).message) } finally { setBusy(false) }
  }
  const mark = (stage: SpxStage) => run(async () => {
    const r = await markSpx([Number(id)], stage)
    toast('ok', `${r.label}.`)
    onChange()
  })
  const saveTracking = () => run(async () => {
    await call(`/api/admin/orders/${id}`, { method: 'PATCH', json: { spx_tracking: tracking }, admin: true })
    toast('ok', tracking ? 'Đã lưu mã vận đơn — khách thấy ở trang đơn hàng.' : 'Đã xoá mã vận đơn.')
    onChange()
  })
  const exportOne = () => run(async () => {
    const r = await exportSpx([Number(id)])
    setReport(r.warnings.length || r.skipped.length ? r : null)
    toast('ok', 'Đã tải file SPX cho đơn này.')
    onChange()
  })
  return (
    <div className="spx-panel">
      <h3>Giao hàng SPX</h3>
      <ol className="spx-steps">
        <li className={o.spx_exported_at ? 'ok' : ''}>Xuất file{o.spx_exported_at ? <small> · {vnTime(o.spx_exported_at)}</small> : null}</li>
        <li className={o.spx_created_at ? 'ok' : ''}>Đã tạo đơn trên spx.vn{o.spx_created_at ? <small> · {vnTime(o.spx_created_at)}</small> : null}</li>
        <li className={o.status === 'shipping' || o.status === 'done' ? 'ok' : ''}>Đang giao</li>
        <li className={o.status === 'done' ? 'ok' : ''}>Giao thành công</li>
      </ol>
      {report && <SpxReportBox r={report} onClose={() => setReport(null)} />}
      <div className="chips">
        <button className="btn btn-ghost btn-sm" disabled={busy} onClick={exportOne}>⬇ Xuất file SPX</button>
        {!o.spx_created_at && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark('created')}>✓ Đã tạo đơn SPX</button>}
        {o.status !== 'shipping' && o.status !== 'done' && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark('shipping')}>Đang giao</button>}
        {o.status !== 'done' && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark('delivered')}>Giao thành công</button>}
        {o.spx_created_at && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => mark('uncreated')}>Bỏ đánh dấu SPX</button>}
      </div>
      <label>Mã vận đơn SPX (tuỳ chọn)
        <span className="spx-track">
          <input type="text" value={tracking} onChange={(e) => setTracking(e.target.value.toUpperCase())} placeholder="VD SPXVN06…" maxLength={40} spellCheck={false} />
          <button className="btn btn-primary btn-sm" disabled={busy || tracking === (o.spx_tracking ?? '')} onClick={saveTracking}>Lưu</button>
        </span>
      </label>
      {o.spx_status && <p className="spx-st-line">Trạng thái SPX: <b>{o.spx_status}</b>{o.spx_status_at && <small className="muted"> · cập nhật {vnTime(o.spx_status_at)} từ file báo cáo</small>}</p>}
      {o.spx_tracking && trackUrl && <a className="spx-link" href={trackUrl} target="_blank" rel="noreferrer">Tra cứu {o.spx_tracking} ↗</a>}
    </div>
  )
}
