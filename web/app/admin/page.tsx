'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL } from '@/lib/status'
import { Empty, Icon, Skeleton } from '@/components/admin/ui'

interface Dash {
  counts: Record<string, number>
  new_orders: number
  claimed: number
  revenue_30d: number
  low_stock: { id: number; name: string; stock: number }[]
  ota: { id: number; name: string; slug: string; ota_build: number; ota_enabled: number; n30: number; cur: number }[]
}
interface O { id: number; code: string; status: string; customer_name: string; total: number; created_at: string }

export default function Dashboard() {
  const [d, setD] = useState<Dash | null>(null)
  const [orders, setOrders] = useState<O[]>([])
  useEffect(() => {
    call<Dash>('/api/admin/dashboard', { admin: true }).then(setD).catch(() => {})
    call<{ orders: O[] }>('/api/admin/orders', { admin: true }).then((r) => setOrders(r.orders.slice(0, 6))).catch(() => {})
  }, [])
  if (!d) return <><div className="adm-head"><h1>Tổng quan</h1></div><Skeleton rows={4} /></>

  const stat = (href: string, icon: string, n: number | string, label: string, tone = '') => (
    <Link className={`adm-stat ${tone}`} href={href}>
      <span className="ic"><Icon n={icon} /></span>
      <span><b>{n}</b><span>{label}</span></span>
    </Link>
  )
  return (
    <>
      <div className="adm-head">
        <h1>Tổng quan</h1>
        <span className="sp" />
        <Link className="btn btn-primary btn-sm" href="/admin/products/new"><Icon n="plus" />Thêm sản phẩm</Link>
      </div>

      <div className="adm-stats">
        {stat('/admin/orders?status=new', 'cart', d.new_orders, d.claimed > 0 ? `Đơn chờ xác nhận · ${d.claimed} đã báo chuyển khoản` : 'Đơn chờ xác nhận', d.new_orders > 0 ? 'warn' : '')}
        {stat('/admin/orders', 'money', formatVnd(d.revenue_30d), 'Doanh thu 30 ngày (không tính đơn huỷ)', 'ok')}
        {stat('/admin/products', 'box', d.counts.products, 'Sản phẩm')}
        {stat('/admin/orders', 'cart', d.counts.orders, 'Tổng số đơn', 'vio')}
      </div>

      <div className="adm-cols">
        <div className="card">
          <div className="adm-card-h"><h3>Đơn hàng mới nhất</h3><Link className="small" href="/admin/orders">Xem tất cả →</Link></div>
          {orders.length === 0 ? <Empty icon="🧾" title="Chưa có đơn hàng" /> : (
            <div className="tbl-wrap" style={{ border: 0, background: 'none' }}>
              <table><tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td><Link className="rowlink" href={`/admin/orders/${o.id}`}>{o.code}</Link><br /><small className="muted">{o.customer_name}</small></td>
                    <td><span className={`badge ${o.status}`}>{STATUS_LABEL[o.status] ?? o.status}</span></td>
                    <td style={{ textAlign: 'right' }}>{formatVnd(o.total)}<br /><small className="muted">{new Date(o.created_at).toLocaleDateString('vi-VN')}</small></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          )}
        </div>
        <div className="card">
          <div className="adm-card-h"><h3>Sắp hết hàng</h3><Link className="small" href="/admin/products">Sản phẩm →</Link></div>
          {d.low_stock.length === 0 ? <Empty icon="✅" title="Tồn kho ổn">Không có sản phẩm sắp hết.</Empty> : (
            <table><tbody>
              {d.low_stock.map((p) => (
                <tr key={p.id}>
                  <td><Link className="rowlink" href={`/admin/products/${p.id}`}>{p.name}</Link></td>
                  <td style={{ textAlign: 'right' }}><span className={`badge ${p.stock === 0 ? 'err' : 'new'}`}>còn {p.stock}</span></td>
                </tr>
              ))}
            </tbody></table>
          )}
        </div>
      </div>

      <div className="card" style={{ marginBottom: 14 }}>
        <div className="adm-card-h"><h3>Tự cập nhật firmware (OTA)</h3><Link className="small" href="/admin/firmwares">Quản lý →</Link></div>
        <p style={{ marginBottom: 10 }}>Thiết bị hỏi <code>/api/ota/&lt;slug&gt;</code> định kỳ. Số thiết bị tính theo 30 ngày gần nhất.</p>
        {d.ota.length === 0 ? <Empty icon="📦" title="Chưa có firmware" /> : (
          <div className="tbl-wrap">
            <table className="adm-table"><thead>
              <tr><th>Firmware</th><th>OTA</th><th>Build mới nhất</th><th>Thiết bị (30 ngày)</th><th>Đã lên bản mới nhất</th></tr>
            </thead><tbody>
              {d.ota.map((o) => (
                <tr key={o.id}>
                  <td><Link className="rowlink" href={`/admin/firmwares/${o.id}`}>{o.name}</Link></td>
                  <td>{o.ota_enabled ? <span className="badge on">bật</span> : <span className="badge">tắt</span>}</td>
                  <td>{o.ota_build || '—'}</td><td>{o.n30}</td><td>{o.cur}</td>
                </tr>
              ))}
            </tbody></table>
          </div>
        )}
      </div>

      <div className="card">
        <h3 style={{ marginBottom: 12 }}>Việc thường làm</h3>
        <div className="adm-quick">
          <Link href="/admin/products/new"><span className="n">1</span><span><b>Đăng bán sản phẩm</b><small>Điền giá, tồn kho; tải ảnh sau khi lưu.</small></span></Link>
          <Link href="/admin/settings#shop"><span className="n">2</span><span><b>Nhận chuyển khoản</b><small>Cài đặt → Cửa hàng: BIN + số tài khoản để bật VietQR.</small></span></Link>
          <Link href="/admin/firmwares/new"><span className="n">3</span><span><b>Thêm firmware mới</b><small>Tạo mạch (nếu mới) → firmware → tải tệp → tạo manifest.</small></span></Link>
        </div>
      </div>
    </>
  )
}
