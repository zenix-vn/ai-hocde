'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { nextStatus, STATUS_LABEL } from '@/lib/status'
import { orderFull, orderSummary, type OrderItem } from '@/lib/order-items'
import { Flash } from '@/components/admin/Shell'
import { Pager } from '@/components/admin/Pager'
import { Empty, Skeleton, useUi } from '@/components/admin/ui'
import { SpxImportButton } from '@/components/admin/SpxImport'
import { exportSpx, markSpx, SpxBadge, SpxReportBox, type SpxReport, type SpxStage } from '@/components/admin/Spx'

interface O {
  id: number; code: string; status: string; customer_name: string; phone: string; province: string
  payment_method: string; payment_status: string; total: number; created_at: string; digital: number; physical: number; paid_claimed_at: string
  deposit?: number; deposit_status?: string
  items?: OrderItem[]
  spx_exported_at: string; spx_created_at: string; spx_tracking: string; spx_status?: string; spx_status_at?: string; ctv_name?: string
}

const SPX_FILTERS: [string, string][] = [['', 'Tất cả'], ['todo', 'Cần tạo đơn SPX'], ['created', 'Đã tạo đơn, chưa giao xong']]

export default function Orders() {
  // Bộ lọc nằm trên địa chỉ (?status=&spx=&q=&page=) để quay lại từ trang chi tiết vẫn đúng chỗ. status rỗng = tất cả.
  const [f, setF] = useState<{ status: string; spx: string; q: string; page: number } | null>(null)
  const { status, spx, q, page } = f ?? { status: 'new', spx: '', q: '', page: 1 }
  const filter = (x: Partial<{ status: string; spx: string; q: string }>) => setF({ status, spx, q, ...x, page: 1 })
  const [info, setInfo] = useState({ total: 0, pages: 1, per: 50 })
  const seq = useRef(0)
  const [rows, setRows] = useState<O[] | null>(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [moving, setMoving] = useState<Set<number>>(new Set())
  const inFlight = useRef(new Set<number>()) // chặn bấm đúp trước khi nút kịp khoá
  const [report, setReport] = useState<SpxReport | null>(null)
  const { toast, confirm } = useUi()

  useEffect(() => {
    const p = new URLSearchParams(location.search)
    const s = p.get('status'), x = p.get('spx') ?? ''
    // Mặc định mở "Chờ xác nhận"; có lọc SPX trên địa chỉ mà không ghi trạng thái thì lấy tất cả.
    setF({ status: s === 'all' ? '' : s && s in STATUS_LABEL ? s : x ? '' : 'new', spx: x, q: p.get('q') ?? '', page: Math.max(1, Number(p.get('page')) || 1) })
  }, [])
  const load = useCallback(() => {
    const p = new URLSearchParams()
    if (status) p.set('status', status)
    if (spx) p.set('spx', spx)
    if (q) p.set('q', q)
    if (page > 1) p.set('page', String(page))
    const url = new URLSearchParams(p)
    if (!status) url.set('status', 'all')
    history.replaceState(history.state, '', `${location.pathname}?${url}`)
    const me = ++seq.current
    return call<{ orders: O[]; total: number; page: number; pages: number; per_page: number }>(`/api/admin/orders?${p}`, { admin: true })
      .then((d) => {
        if (me !== seq.current) return // đã đổi bộ lọc / trang trong lúc chờ
        setRows(d.orders); setErr(''); setInfo({ total: d.total, pages: d.pages, per: d.per_page })
        if (d.page !== page) setF((o) => o && { ...o, page: d.page })
        const ids = new Set(d.orders.map((o) => o.id))
        setSel((s) => new Set([...s].filter((id) => ids.has(id)))) // bỏ chọn đơn không còn trong danh sách
      })
      .catch((e) => { if (me === seq.current) setErr(e.message) })
  }, [status, spx, q, page])
  const ready = !!f
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load, ready])
  const goPage = (n: number) => { setF({ status, spx, q, page: n }); window.scrollTo({ top: 0 }) }

  const shippable = (o: O) => o.physical > 0 && o.status !== 'cancelled'
  const visible = rows ?? []
  const pickable = visible.filter(shippable)
  const allOn = pickable.length > 0 && pickable.every((o) => sel.has(o.id))
  const toggle = (id: number) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const toggleAll = () => setSel(allOn ? new Set() : new Set(pickable.map((o) => o.id)))
  const ids = visible.filter((o) => sel.has(o.id)).map((o) => o.id)

  // Chuyển đơn sang bước kế tiếp. Dòng ở nguyên chỗ (kể cả khi không còn khớp tab) để bấm liền tay không trúng nhầm đơn khác.
  async function advance(o: O, to: string) {
    if (inFlight.current.has(o.id)) return
    inFlight.current.add(o.id)
    setMoving((s) => new Set(s).add(o.id))
    try {
      await call(`/api/admin/orders/${o.id}`, { method: 'PATCH', json: { status: to, from_status: o.status }, admin: true })
      setRows((l) => l && l.map((x) => (x.id === o.id ? { ...x, status: to } : x)))
      toast('ok', `${o.code}: đã chuyển sang “${STATUS_LABEL[to]}”.`)
      window.dispatchEvent(new Event('aihd-orders'))
    } catch (e) {
      toast('warn', (e as Error).message)
      if (e instanceof ApiError && e.status === 409) load()
    } finally { inFlight.current.delete(o.id); setMoving((s) => { const n = new Set(s); n.delete(o.id); return n }) }
  }
  async function doExport() {
    setBusy(true)
    try {
      const r = await exportSpx(ids)
      setReport(r)
      toast('ok', `Đã xuất ${r.exported} đơn ra file SPX.`)
      load()
    } catch (e) {
      toast('warn', (e as Error).message)
    } finally { setBusy(false) }
  }
  async function doMark(stage: SpxStage) {
    if (stage === 'delivered' && !(await confirm({ title: `Đánh dấu ${ids.length} đơn giao thành công?`, text: 'Đơn chuyển sang “Hoàn tất”.', ok: 'Giao thành công' }))) return
    if (stage === 'uncreated' && !(await confirm({ title: `Bỏ đánh dấu “đã tạo đơn SPX” cho ${ids.length} đơn?`, text: 'Trạng thái đơn giữ nguyên.', ok: 'Bỏ đánh dấu' }))) return
    setBusy(true)
    try {
      const r = await markSpx(ids, stage)
      toast(r.skipped.length ? 'warn' : 'ok', `${r.label}: ${r.changed} đơn.${r.skipped.length ? ' Bỏ qua: ' + r.skipped.join(', ') : ''}`)
      setSel(new Set())
      load()
    } catch (e) {
      toast('warn', (e as Error).message)
    } finally { setBusy(false) }
  }

  return (
    <>
      <div className="adm-head"><h1>Đơn hàng</h1>{rows && <span className="badge" style={{ alignSelf: 'center' }}>{info.total}</span>}
        <span className="sp" /><SpxImportButton onDone={load} /></div>
      {err && <Flash kind="warn">{err}</Flash>}
      {report && <SpxReportBox r={report} onClose={() => setReport(null)} />}
      <div className="adm-seg" role="tablist" aria-label="Lọc theo trạng thái">
        {[['', 'Tất cả'], ...Object.entries(STATUS_LABEL)].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => filter({ status: k })}>{l}</button>
        ))}
      </div>
      <div className="adm-seg spx-seg" role="tablist" aria-label="Lọc theo giao hàng SPX">
        <span className="spx-seg-l">Giao SPX</span>
        {SPX_FILTERS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={spx === k} className={spx === k ? 'on' : ''} onClick={() => filter({ spx: k, ...(k && status === 'new' ? { status: '' } : {}) })}>{l}</button>
        ))}
      </div>
      <div className="shop-bar">
        <input className="search" type="search" placeholder="Tìm mã đơn, SĐT, tên, mã vận đơn…" value={q} onChange={(e) => filter({ q: e.target.value })} aria-label="Tìm đơn hàng" />
      </div>
      {ids.length > 0 && (
        <div className="spx-bulk" role="toolbar" aria-label="Thao tác với đơn đã chọn">
          <b>Đã chọn {ids.length}</b>
          <button className="btn btn-primary btn-sm" disabled={busy} onClick={doExport}>⬇ Xuất file SPX</button>
          <span className="spx-bulk-sep" />
          <span className="muted">Đánh dấu:</span>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => doMark('created')}>Đã tạo đơn SPX</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => doMark('shipping')}>Đang giao</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => doMark('delivered')}>Giao thành công</button>
          <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => doMark('uncreated')}>Bỏ đánh dấu SPX</button>
          <button className="btn btn-ghost btn-sm spx-bulk-x" onClick={() => setSel(new Set())}>Bỏ chọn</button>
        </div>
      )}
      {!rows ? <Skeleton /> : (
        <div className="tbl-wrap">
          <table className="adm-table">
            <thead><tr>
              <th className="spx-ck"><input type="checkbox" checked={allOn} onChange={toggleAll} disabled={pickable.length === 0} aria-label="Chọn tất cả đơn cần giao" title="Chọn tất cả đơn có hàng cần giao" /></th>
              <th>Mã đơn</th><th>Khách</th><th>Sản phẩm</th><th>Thanh toán</th><th style={{ textAlign: 'right' }}>Tổng</th><th>Trạng thái</th><th>Ngày</th>
            </tr></thead>
            <tbody>
              {rows.map((o) => {
                const to = nextStatus(o.status, o.physical > 0)
                return <tr key={o.id} className={sel.has(o.id) ? 'sel' : undefined}>
                  <td className="spx-ck">{shippable(o) && <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Chọn đơn ${o.code}`} />}</td>
                  <td>
                    <Link className="rowlink" href={`/admin/orders/${o.id}`} title={o.code} aria-label={`Đơn ${o.code}`}>..{o.code.slice(-4)}</Link>
                    {o.digital ? <><br /><span className="badge" style={{ marginTop: 3 }}>Firmware</span></> : null}
                    {o.physical > 0 && <SpxBadge o={o} />}
                  </td>
                  <td>{o.customer_name}<br /><small className="muted">{o.phone}{o.province ? ` · ${o.province}` : ''}</small>{o.ctv_name && <small className="od-ctv">CTV: {o.ctv_name}</small>}</td>
                  <td className="od-items" title={orderFull(o.items ?? [])}>{orderSummary(o.items ?? []) || '—'}</td>
                  <td>{o.payment_method === 'bank' ? 'Chuyển khoản' : o.payment_method === 'free' ? 'Miễn phí' : 'COD'}<br /><span className={`badge ${o.payment_status}`}>{o.payment_status === 'paid' ? 'đã thu' : 'chưa thu'}</span>{o.payment_status !== 'paid' && o.paid_claimed_at && o.status !== 'cancelled' ? <> <span className="badge new">KH báo đã chuyển</span></> : null}
                    {!!o.deposit && o.status !== 'cancelled' && <><br /><span className={`badge ${o.deposit_status === 'paid' ? 'paid' : o.deposit_status === 'claimed' ? 'new' : ''}`} style={{ marginTop: 3 }} title={`Cọc ${formatVnd(o.deposit)}`}>{o.deposit_status === 'paid' ? 'đã nhận cọc' : o.deposit_status === 'claimed' ? 'KH báo đã cọc' : 'chờ cọc'}</span></>}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatVnd(o.total)}</td>
                  <td><span className={`badge ${o.status}`}>{STATUS_LABEL[o.status] ?? o.status}</span>
                    {to && <><br /><button type="button" className="od-next" disabled={moving.has(o.id)} onClick={() => advance(o, to)} title={`Chuyển đơn ${o.code} sang “${STATUS_LABEL[to]}”`}>→ {STATUS_LABEL[to]}</button></>}</td>
                  <td className="muted">{new Date(o.created_at).toLocaleString('vi-VN')}</td>
                </tr>
              })}
              {rows.length === 0 && <tr><td colSpan={8}><Empty icon="🧾" title={status === 'new' && !q && !spx ? 'Không có đơn chờ xác nhận' : 'Không có đơn nào'}>{status ? <button type="button" className="linkbtn" onClick={() => filter({ status: '' })}>{q ? 'Tìm trong tất cả đơn' : 'Xem tất cả đơn'}</button> : 'Thử đổi bộ lọc hoặc từ khoá.'}</Empty></td></tr>}
            </tbody>
          </table>
        </div>
      )}
      {rows && <Pager page={page} pages={info.pages} total={info.total} per={info.per} unit="đơn" onGo={goPage} />}
    </>
  )
}
