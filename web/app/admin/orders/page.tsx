'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { orderFull, orderSummary, type OrderItem } from '@/lib/order-items'
import { Flash } from '@/components/admin/Shell'
import { Empty, Skeleton, useUi } from '@/components/admin/ui'
import { SpxImportButton } from '@/components/admin/SpxImport'
import { exportSpx, markSpx, SpxBadge, SpxReportBox, type SpxReport, type SpxStage } from '@/components/admin/Spx'

interface O {
  id: number; code: string; status: string; customer_name: string; phone: string; province: string
  payment_method: string; payment_status: string; total: number; created_at: string; digital: number; physical: number; paid_claimed_at: string
  deposit?: number; deposit_status?: string
  items?: OrderItem[]
  spx_exported_at: string; spx_created_at: string; spx_tracking: string; spx_status?: string; spx_status_at?: string
}

const SPX_FILTERS: [string, string][] = [['', 'Tất cả'], ['todo', 'Cần tạo đơn SPX'], ['created', 'Đã tạo đơn, chưa giao xong']]

export default function Orders() {
  const [status, setStatus] = useState('')
  const [spx, setSpx] = useState('')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<O[] | null>(null)
  const [err, setErr] = useState('')
  const [sel, setSel] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState(false)
  const [report, setReport] = useState<SpxReport | null>(null)
  const { toast, confirm } = useUi()

  useEffect(() => {
    const p = new URLSearchParams(location.search)
    setStatus(p.get('status') ?? '')
    setSpx(p.get('spx') ?? '')
  }, [])
  const load = useCallback(() => {
    const p = new URLSearchParams()
    if (status) p.set('status', status)
    if (spx) p.set('spx', spx)
    if (q) p.set('q', q)
    return call<{ orders: O[] }>(`/api/admin/orders?${p}`, { admin: true })
      .then((d) => {
        setRows(d.orders); setErr('')
        const ids = new Set(d.orders.map((o) => o.id))
        setSel((s) => new Set([...s].filter((id) => ids.has(id)))) // bỏ chọn đơn không còn trong danh sách
      })
      .catch((e) => setErr(e.message))
  }, [status, spx, q])
  useEffect(() => {
    const t = setTimeout(load, 200)
    return () => clearTimeout(t)
  }, [load])

  const shippable = (o: O) => o.physical > 0 && o.status !== 'cancelled'
  const visible = rows ?? []
  const pickable = visible.filter(shippable)
  const allOn = pickable.length > 0 && pickable.every((o) => sel.has(o.id))
  const toggle = (id: number) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n })
  const toggleAll = () => setSel(allOn ? new Set() : new Set(pickable.map((o) => o.id)))
  const ids = visible.filter((o) => sel.has(o.id)).map((o) => o.id)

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
      <div className="adm-head"><h1>Đơn hàng</h1>{rows && <span className="badge" style={{ alignSelf: 'center' }}>{rows.length}</span>}
        <span className="sp" /><SpxImportButton onDone={load} /></div>
      {err && <Flash kind="warn">{err}</Flash>}
      {report && <SpxReportBox r={report} onClose={() => setReport(null)} />}
      <div className="adm-seg" role="tablist" aria-label="Lọc theo trạng thái">
        {[['', 'Tất cả'], ...Object.entries(STATUS_LABEL)].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      <div className="adm-seg spx-seg" role="tablist" aria-label="Lọc theo giao hàng SPX">
        <span className="spx-seg-l">Giao SPX</span>
        {SPX_FILTERS.map(([k, l]) => (
          <button key={k} role="tab" aria-selected={spx === k} className={spx === k ? 'on' : ''} onClick={() => setSpx(k)}>{l}</button>
        ))}
      </div>
      <div className="shop-bar">
        <input className="search" type="search" placeholder="Tìm mã đơn, SĐT, tên, mã vận đơn…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm đơn hàng" />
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
              {rows.map((o) => (
                <tr key={o.id} className={sel.has(o.id) ? 'sel' : undefined}>
                  <td className="spx-ck">{shippable(o) && <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} aria-label={`Chọn đơn ${o.code}`} />}</td>
                  <td>
                    <Link className="rowlink" href={`/admin/orders/${o.id}`}>{o.code}</Link>
                    {o.digital ? <><br /><span className="badge" style={{ marginTop: 3 }}>Firmware</span></> : null}
                    {o.physical > 0 && <SpxBadge o={o} />}
                  </td>
                  <td>{o.customer_name}<br /><small className="muted">{o.phone}{o.province ? ` · ${o.province}` : ''}</small></td>
                  <td className="od-items" title={orderFull(o.items ?? [])}>{orderSummary(o.items ?? []) || '—'}</td>
                  <td>{o.payment_method === 'bank' ? 'Chuyển khoản' : o.payment_method === 'free' ? 'Miễn phí' : 'COD'}<br /><span className={`badge ${o.payment_status}`}>{o.payment_status === 'paid' ? 'đã thu' : 'chưa thu'}</span>{o.payment_status !== 'paid' && o.paid_claimed_at && o.status !== 'cancelled' ? <> <span className="badge new">KH báo đã chuyển</span></> : null}
                    {!!o.deposit && o.status !== 'cancelled' && <><br /><span className={`badge ${o.deposit_status === 'paid' ? 'paid' : o.deposit_status === 'claimed' ? 'new' : ''}`} style={{ marginTop: 3 }} title={`Cọc ${formatVnd(o.deposit)}`}>{o.deposit_status === 'paid' ? 'đã nhận cọc' : o.deposit_status === 'claimed' ? 'KH báo đã cọc' : 'chờ cọc'}</span></>}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatVnd(o.total)}</td>
                  <td><span className={`badge ${o.status}`}>{STATUS_LABEL[o.status] ?? o.status}</span></td>
                  <td className="muted">{new Date(o.created_at).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={8}><Empty icon="🧾" title="Không có đơn nào">Thử đổi bộ lọc hoặc từ khoá.</Empty></td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
