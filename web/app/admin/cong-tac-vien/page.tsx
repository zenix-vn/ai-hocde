'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { call } from '@/lib/client-api'
import { CTV_STATUS, parsePct, pct, pctInput, type CtvConf } from '@/lib/ctv'
import { thumbOf } from '@/lib/img'
import { formatVnd } from '@/lib/text'
import { Flash } from '@/components/admin/Shell'
import { Empty, Icon, Skeleton, useUi } from '@/components/admin/ui'
import { Ava } from '@/components/admin/UserBits'

/* Cộng tác viên: duyệt đăng ký, doanh thu theo khoảng ngày, số phải trả, hoa hồng riêng theo sản phẩm. */

interface C {
  id: number; code: string; status: string; name: string; phone: string; channel: string; rate: number; email: string; picture: string; created_at: string
  orders: number; revenue: number; revenue_done: number; commission: number; visits: number; upcoming: number; paid: number; due: number
}
interface Data { config: CtvConf; items: C[]; shop_revenue: number }

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
function preset(k: string): [string, string] {
  const n = new Date(), y = n.getFullYear(), m = n.getMonth()
  if (k === 'thang') return [ymd(new Date(y, m, 1)), ymd(new Date(y, m + 1, 0))]
  if (k === 'truoc') return [ymd(new Date(y, m - 1, 1)), ymd(new Date(y, m, 0))]
  if (k === 'nam') return [`${y}-01-01`, `${y}-12-31`]
  return ['', '']
}

export default function CtvAdmin() {
  const [tab, setTab] = useState<'list' | 'rates'>('list')
  const [k, setK] = useState('thang')
  const [range, setRange] = useState<[string, string]>(() => preset('thang'))
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [email, setEmail] = useState<string | null>(null)
  const { toast } = useUi()
  const router = useRouter()

  useEffect(() => {
    let live = true
    call<Data>(`/api/admin/ctv?from=${range[0]}&to=${range[1]}`, { admin: true }).then((r) => { if (live) { setD(r); setErr('') } }).catch((e) => { if (live) setErr((e as Error).message) })
    return () => { live = false }
  }, [range])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    try {
      const r = await call<{ ctv: { id: number } }>('/api/admin/ctv', { method: 'POST', json: { email }, admin: true })
      router.push(`/admin/cong-tac-vien/${r.ctv.id}`)
    } catch (ex) { toast('warn', (ex as Error).message) }
  }

  if (err && !d) return <Flash kind="warn">{err}</Flash>
  if (!d) return <><div className="adm-head"><h1>Cộng tác viên</h1></div><Skeleton /></>
  const sum = (f: (c: C) => number) => d.items.reduce((n, c) => n + f(c), 0)
  const rev = sum((c) => c.revenue)
  const wait = d.items.filter((c) => c.status === 'pending').length
  const ready = d.items.filter((c) => c.due > 0 && c.due >= d.config.min_payout).length

  return (
    <>
      <div className="adm-head">
        <h1>Cộng tác viên</h1>
        <span className="sp" />
        <Link className="btn btn-ghost" href="/admin/settings#ctv"><Icon n="gear" />Cài đặt</Link>
        <button type="button" className="btn btn-primary" onClick={() => setEmail(email === null ? '' : null)}><Icon n="plus" />Thêm người</button>
      </div>
      {!d.config.on && <Flash kind="warn">Chương trình đang tắt: chưa nhận đăng ký và chưa ghi nhận đơn. Đặt mức hoa hồng rồi bật ở <Link href="/admin/settings#ctv">Cài đặt</Link>.</Flash>}
      {email !== null && (
        <form className="card adm-form ctv-add" onSubmit={add}>
          <label>Email Google của cộng tác viên<input type="text" inputMode="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="ten@gmail.com" />
            <span className="help">Người này cần đăng nhập ai.hocde.vn ít nhất một lần. Thêm xong là hoạt động ngay.</span></label>
          <button className="btn btn-primary">Thêm</button>
        </form>
      )}
      <div className="pl-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'list'} onClick={() => setTab('list')}>Danh sách <span>{d.items.length}</span></button>
        <button type="button" role="tab" aria-selected={tab === 'rates'} onClick={() => setTab('rates')}>Hoa hồng theo sản phẩm</button>
      </div>
      {tab === 'rates' ? <Rates /> : <>
        <div className="rvm-bar ctv-range">
          <select value={k} aria-label="Khoảng thời gian" onChange={(e) => { setK(e.target.value); if (e.target.value !== 'tuy') setRange(preset(e.target.value)) }}>
            <option value="thang">Tháng này</option><option value="truoc">Tháng trước</option><option value="nam">Năm nay</option><option value="het">Từ trước tới nay</option><option value="tuy">Tuỳ chọn ngày</option>
          </select>
          {k === 'tuy' && <>
            <input type="date" value={range[0]} max={range[1] || undefined} onChange={(e) => setRange([e.target.value, range[1]])} aria-label="Từ ngày" />
            <input type="date" value={range[1]} min={range[0] || undefined} onChange={(e) => setRange([range[0], e.target.value])} aria-label="Đến ngày" />
          </>}
        </div>
        <div className="in-kpis ctv-kpis">
          <div className="card in-kpi"><span className="in-kpi-l">Doanh thu qua cộng tác viên</span><b>{formatVnd(rev)}</b><span className="in-kpi-s">{sum((c) => c.orders)} đơn{d.shop_revenue > 0 && `, ${Math.round((rev / d.shop_revenue) * 100)}% doanh thu cửa hàng`}</span></div>
          <div className="card in-kpi"><span className="in-kpi-l">Hoa hồng phát sinh</span><b>{formatVnd(sum((c) => c.commission))}</b><span className="in-kpi-s">Trong khoảng đang chọn</span></div>
          <div className="card in-kpi"><span className="in-kpi-l">Cần trả bây giờ</span><b>{formatVnd(sum((c) => Math.max(c.due, 0)))}</b><span className="in-kpi-s">{ready ? `${ready} người đủ mức trả` : 'Chưa ai đủ mức trả'}</span></div>
          <div className="card in-kpi"><span className="in-kpi-l">Sắp phải trả</span><b>{formatVnd(sum((c) => c.upcoming))}</b><span className="in-kpi-s">Đơn đang giao hoặc đang giữ</span></div>
        </div>
        {wait > 0 && <Flash kind="ok">Có <b>{wait}</b> đăng ký chờ duyệt. Bấm vào tên để xem và duyệt.</Flash>}
        {d.items.length === 0 ? <Empty icon="🤝" title="Chưa có cộng tác viên">Bật chương trình rồi gửi trang <a href="/cong-tac-vien" target="_blank" rel="noopener">/cong-tac-vien</a> cho họ đăng ký, hoặc bấm “Thêm người”.</Empty> : (
          <div className="tbl-wrap"><table className="adm-table us-table ctv-table">
            <thead><tr><th>Cộng tác viên</th><th>Trạng thái</th><th>Mở link</th><th>Đơn</th><th>Doanh thu</th><th>Hoa hồng</th><th>Cần trả</th><th>Đã trả</th></tr></thead>
            <tbody>{d.items.map((c) => (
              <tr key={c.id}>
                <td><Link className="us-who" href={`/admin/cong-tac-vien/${c.id}`}><Ava u={c as unknown as Record<string, string | number>} /><span><b>{c.name}</b><small>{c.code}, {c.rate < 0 ? pct(d.config.rate) : pct(c.rate)}</small></span></Link></td>
                <td><span className={`badge ${CTV_STATUS[c.status]?.[1] ?? ''}`}>{CTV_STATUS[c.status]?.[0] ?? c.status}</span></td>
                <td>{c.visits || '—'}</td>
                <td>{c.orders || '—'}</td>
                <td>{c.revenue ? formatVnd(c.revenue) : '—'}</td>
                <td>{c.commission ? formatVnd(c.commission) : '—'}</td>
                <td>{c.due ? <b className={c.due < 0 ? 'neg' : c.due >= d.config.min_payout ? 'pos' : ''}>{formatVnd(c.due)}</b> : '—'}</td>
                <td>{c.paid ? formatVnd(c.paid) : '—'}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        <p className="muted small ctv-note">Mở link, đơn, doanh thu và hoa hồng tính theo ngày đặt đơn trong khoảng đang chọn, không gồm đơn huỷ. Cần trả và đã trả tính từ trước tới nay.</p>
      </>}
    </>
  )
}

interface P { id: number; name: string; image: string; price: number; visible: number; rate: number }
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/gi, 'd').toLowerCase()

function Rates() {
  const [d, setD] = useState<{ items: P[]; rate: number } | null>(null)
  const [q, setQ] = useState('')
  const { toast } = useUi()
  const load = useCallback(() => { call<{ items: P[]; rate: number }>('/api/admin/ctv/products', { admin: true }).then(setD).catch((e) => toast('warn', (e as Error).message)) }, [toast])
  useEffect(load, [load])
  if (!d) return <Skeleton />
  async function save(p: P, el: HTMLInputElement) {
    const v = parsePct(el.value)
    if (v === null) { toast('warn', 'Hoa hồng từ 0 tới 50%.'); el.value = pctInput(p.rate); return }
    if (v === p.rate) return
    try {
      await call(`/api/admin/ctv/products/${p.id}`, { method: 'PUT', json: { rate: v }, admin: true })
      setD((o) => o && { ...o, items: o.items.map((x) => (x.id === p.id ? { ...x, rate: v } : x)) })
      toast('ok', v < 0 ? `${p.name}: theo mức chung.` : `${p.name}: ${pct(v)}.`)
    } catch (e) { toast('warn', (e as Error).message); el.value = pctInput(p.rate) }
  }
  const s = fold(q.trim())
  return (
    <>
      <p className="muted br-lead">Để trống thì tính theo mức của cộng tác viên hoặc mức chung ({pct(d.rate)}). Nhập 0 để không trả hoa hồng cho sản phẩm đó. Chỉ áp dụng cho đơn đặt sau khi sửa.</p>
      <div className="rvm-bar ctv-range"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" /></div>
      <div className="tbl-wrap"><table className="adm-table ctv-rates">
        <thead><tr><th>Sản phẩm</th><th>Giá bán</th><th>Hoa hồng riêng</th></tr></thead>
        <tbody>{d.items.filter((p) => !s || fold(p.name).includes(s)).map((p) => (
          <tr key={p.id} className={p.visible ? '' : 'off'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <td><span className="ctv-p">{p.image ? <img src={thumbOf(p.image)} alt="" width={40} height={40} loading="lazy" /> : <i />}{p.name}</span></td>
            <td>{formatVnd(p.price)}</td>
            <td><span className="ctv-pct"><input type="text" inputMode="decimal" defaultValue={pctInput(p.rate)} placeholder={pctInput(d.rate)} aria-label={`Hoa hồng riêng của ${p.name}, phần trăm`} onBlur={(e) => save(p, e.target)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} />%</span></td>
          </tr>
        ))}</tbody>
      </table></div>
    </>
  )
}
