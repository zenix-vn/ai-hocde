'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { Flash } from '@/components/admin/Shell'
import { Empty, Skeleton } from '@/components/admin/ui'

interface O {
  id: number; code: string; status: string; customer_name: string; phone: string
  payment_method: string; payment_status: string; total: number; created_at: string; digital: number; paid_claimed_at: string
}

export default function Orders() {
  const [status, setStatus] = useState('')
  const [q, setQ] = useState('')
  const [rows, setRows] = useState<O[] | null>(null)
  const [err, setErr] = useState('')
  useEffect(() => { setStatus(new URLSearchParams(location.search).get('status') ?? '') }, [])
  useEffect(() => {
    const t = setTimeout(() => {
      const p = new URLSearchParams()
      if (status) p.set('status', status)
      if (q) p.set('q', q)
      call<{ orders: O[] }>(`/api/admin/orders?${p}`, { admin: true }).then((d) => { setRows(d.orders); setErr('') }).catch((e) => setErr(e.message))
    }, 200)
    return () => clearTimeout(t)
  }, [status, q])
  return (
    <>
      <div className="adm-head"><h1>Đơn hàng</h1>{rows && <span className="badge" style={{ alignSelf: 'center' }}>{rows.length}</span>}</div>
      {err && <Flash kind="warn">{err}</Flash>}
      <div className="adm-seg" role="tablist" aria-label="Lọc theo trạng thái">
        {[['', 'Tất cả'], ...Object.entries(STATUS_LABEL)].map(([k, l]) => (
          <button key={k} role="tab" aria-selected={status === k} className={status === k ? 'on' : ''} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      <div className="shop-bar">
        <input className="search" type="search" placeholder="Tìm mã đơn, SĐT, tên…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm đơn hàng" />
      </div>
      {!rows ? <Skeleton /> : (
        <div className="tbl-wrap">
          <table className="adm-table">
            <thead><tr><th>Mã đơn</th><th>Khách</th><th>Thanh toán</th><th style={{ textAlign: 'right' }}>Tổng</th><th>Trạng thái</th><th>Ngày</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td><Link className="rowlink" href={`/admin/orders/${o.id}`}>{o.code}</Link>{o.digital ? <><br /><span className="badge" style={{ marginTop: 3 }}>Firmware</span></> : null}</td>
                  <td>{o.customer_name}<br /><small className="muted">{o.phone}</small></td>
                  <td>{o.payment_method === 'bank' ? 'Chuyển khoản' : o.payment_method === 'free' ? 'Miễn phí' : 'COD'}<br /><span className={`badge ${o.payment_status}`}>{o.payment_status === 'paid' ? 'đã thu' : 'chưa thu'}</span>{o.payment_status !== 'paid' && o.paid_claimed_at && o.status !== 'cancelled' ? <> <span className="badge new">KH báo đã chuyển</span></> : null}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatVnd(o.total)}</td>
                  <td><span className={`badge ${o.status}`}>{STATUS_LABEL[o.status] ?? o.status}</span></td>
                  <td className="muted">{new Date(o.created_at).toLocaleString('vi-VN')}</td>
                </tr>
              ))}
              {rows.length === 0 && <tr><td colSpan={6}><Empty icon="🧾" title="Không có đơn nào">Thử đổi bộ lọc hoặc từ khoá.</Empty></td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
