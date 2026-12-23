'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton } from '@/components/admin/ui'
import { Ava, ago } from '@/components/admin/UserBits'

/* Người dùng đăng ký bằng tài khoản Google: thông tin, đơn hàng, đánh giá, hoạt động gần đây. */

type U = Record<string, string | number>
interface Data { items: U[]; total: number; stats: Record<string, number> }

const SORTS: [string, string][] = [['recent', 'Mới đăng ký'], ['active', 'Hoạt động gần đây'], ['orders', 'Nhiều đơn'], ['spent', 'Chi tiêu nhiều'], ['logins', 'Đăng nhập nhiều']]
const DEV: Record<string, string> = { desktop: 'Máy tính', mobile: 'Điện thoại', tablet: 'Máy tính bảng' }

export default function Users() {
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [qq, setQq] = useState('')
  const [sort, setSort] = useState('recent')

  const load = useCallback(async (offset = 0) => {
    try {
      const r = await call<Data>(`/api/admin/users?${new URLSearchParams({ q: qq, sort, offset: String(offset) })}`, { admin: true })
      setD((o) => (offset && o ? { ...r, items: [...o.items, ...r.items] } : r)); setErr('')
    } catch (e) { setErr((e as Error).message) }
  }, [qq, sort])
  useEffect(() => { load() }, [load])
  useEffect(() => { const t = setTimeout(() => setQq(q.trim()), 300); return () => clearTimeout(t) }, [q])

  if (err && !d) return <Flash kind="warn">{err}</Flash>
  const s = d?.stats ?? {}
  return (
    <div className="us">
      <div className="adm-head">
        <h1>Người dùng</h1>
        <span className="sub">Tài khoản đăng ký bằng Google — bấm vào một người để xem đơn hàng, đánh giá và hành trình trên site</span>
      </div>
      <div className="in-kpis us-kpis">
        {[['Tổng tài khoản', s.total], ['Đăng ký 30 ngày', s.new_30d], ['Hoạt động 30 ngày', s.active_30d], ['Đã mua hàng', s.buyers]].map(([l, v]) => (
          <div key={String(l)} className="card in-kpi"><span className="in-kpi-l">{l}</span><b>{Number(v ?? 0).toLocaleString('vi-VN')}</b></div>
        ))}
      </div>
      <div className="rvm-bar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm tên, email, số điện thoại…" aria-label="Tìm người dùng" />
        <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sắp xếp">{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      {!d ? <Skeleton /> : d.items.length === 0 ? <div className="card rvm-empty"><Icon n="user" /><p>{qq ? 'Không tìm thấy.' : 'Chưa có ai đăng ký.'}</p></div> : (
        <div className="tbl-wrap">
          <table className="adm-table us-table">
            <thead><tr><th>Người dùng</th><th>Đăng ký</th><th>Hoạt động gần nhất</th><th>Đơn hàng</th><th>Chi tiêu</th><th>Nạp FW</th><th>Đánh giá</th><th>Nguồn</th></tr></thead>
            <tbody>
              {d.items.map((u) => (
                <tr key={u.id}>
                  <td><Link className="us-who" href={`/admin/users/${u.id}`}><Ava u={u} /><span><b>{u.name || '(chưa có tên)'}</b><small>{u.email}</small></span></Link></td>
                  <td title={String(u.created_at)}>{new Date(String(u.created_at)).toLocaleDateString('vi-VN')}</td>
                  <td>{ago(u.last_seen || u.last_login)}<small className="us-sub">{DEV[String(u.device)] ?? ''}{Number(u.login_count) > 1 ? ` · ${u.login_count} lần đăng nhập` : ''}</small></td>
                  <td>{Number(u.orders) || '—'}</td>
                  <td>{Number(u.spent) ? formatVnd(Number(u.spent)) : '—'}</td>
                  <td>{Number(u.flashes) || '—'}</td>
                  <td>{Number(u.reviews) || '—'}</td>
                  <td className="muted small">{u.first_ref || 'trực tiếp'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {d && d.items.length < d.total && <button type="button" className="btn btn-ghost" onClick={() => load(d.items.length)}>Xem thêm ({d.total - d.items.length})</button>}
    </div>
  )
}
