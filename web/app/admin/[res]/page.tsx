'use client'

import Link from 'next/link'
import { useParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { Flash } from '@/components/admin/Shell'
import { Empty, Icon, Skeleton, useUi } from '@/components/admin/ui'
import ProductList from '@/components/admin/ProductList'
import FeaturedList from '@/components/admin/FeaturedList'

interface Schema { key: string; title: string; one: string; list: { name: string; label: string }[] }
type Row = Record<string, unknown>

export default function List() {
  const { res } = useParams<{ res: string }>()
  const { toast, confirm } = useUi()
  const [schema, setSchema] = useState<Schema | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null)
  const [labels, setLabels] = useState<Record<string, Record<string, string>>>({})
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<'all' | 'noi-bat'>('all') // chỉ dùng ở Sản phẩm; nhớ trong địa chỉ (?tab=noi-bat)
  useEffect(() => { setTab(res === 'products' && new URLSearchParams(location.search).get('tab') === 'noi-bat' ? 'noi-bat' : 'all') }, [res])
  const pickTab = (t: 'all' | 'noi-bat') => {
    setTab(t)
    window.history.replaceState(null, '', t === 'all' ? location.pathname : `${location.pathname}?tab=${t}`)
  }

  const load = useCallback(() => {
    setErr('')
    Promise.all([
      call<Schema>(`/api/admin/schema/${res}`, { admin: true }),
      call<{ rows: Row[]; labels: Record<string, Record<string, string>> }>(`/api/admin/res/${res}`, { admin: true }),
    ])
      .then(([s, r]) => { setSchema(s); setRows(r.rows); setLabels(r.labels) })
      .catch((e) => setErr(e.message))
  }, [res])
  useEffect(() => { setSchema(null); setRows(null); setQ(''); load() }, [load])

  async function del(r: Row) {
    const ok = await confirm({ title: `Xoá ${schema?.one}?`, text: 'Thao tác này không thể hoàn tác.', ok: 'Xoá', danger: true })
    if (!ok) return
    try {
      await call(`/api/admin/res/${res}/${r.id}`, { method: 'DELETE', admin: true })
      toast('ok', `Đã xoá ${schema?.one}.`)
      load()
    } catch (e) { toast('warn', (e as Error).message) }
  }

  const cell = useCallback((r: Row, col: string) => {
    const v = r[col]
    if (col === 'visible') return v ? <span className="badge on">Hiện</span> : <span className="badge">Ẩn</span>
    if (col === 'price' || col === 'price_hint') return Number(v) > 0 ? formatVnd(Number(v)) : '—'
    // eslint-disable-next-line @next/next/no-img-element
    if (col === 'image') return v ? <img className="adm-thumb" src={String(v)} alt="" /> : null
    if (col === 'value' && res === 'gifts') return r.kind === 'percent' ? `${v}%` : r.kind === 'item' ? '—' : r.kind === 'ship' && !Number(v) ? 'Miễn phí' : formatVnd(Number(v))
    if (col === 'quantity' && res === 'gifts') return Number(v) > 0 ? String(v) : 'Không giới hạn'
    if (col === 'solder' || col === 'featured') return v ? 'Có' : '—'
    if (col === 'kind' && res === 'menu') return v === 'boards' ? 'Tự liệt kê mạch' : 'Liên kết'
    if (col === 'label' && r.parent_id) return `↳ ${v}`
    if (labels[col]) return labels[col][String(v ?? '')] ?? '—'
    if (typeof v === 'string' && /^\d{4}-\d\d-\d\d/.test(v)) return <span style={{ whiteSpace: 'nowrap' }}>{v}</span>
    return String(v ?? '')
  }, [labels, res])

  const shown = useMemo(() => {
    if (!rows) return []
    const s = q.trim().toLowerCase()
    if (!s) return rows
    return rows.filter((r) => Object.values(r).some((v) => typeof v !== 'object' && String(v ?? '').toLowerCase().includes(s)))
  }, [rows, q])

  if (err && !schema) return <Flash kind="warn">{err}</Flash>
  if (!schema || !rows) return <><div className="adm-head"><h1>&nbsp;</h1></div><Skeleton /></>

  return (
    <>
      <div className="adm-head">
        <h1>{schema.title}</h1>
        <span className="badge" style={{ alignSelf: 'center' }}>{rows.length}</span>
        <span className="sp" />
        {res === 'products' && <Link className="btn btn-ghost" href="/admin/shopee"><Icon n="ext" />Xuất Shopee</Link>}
        <Link className="btn btn-primary" href={`/admin/${res}/new`}><Icon n="plus" />Thêm {schema.one}</Link>
      </div>
      {err && <Flash kind="warn">{err}</Flash>}
      {res === 'products' ? <>
        <div className="pl-tabs" role="tablist" aria-label="Sản phẩm">
          <button type="button" role="tab" aria-selected={tab === 'all'} onClick={() => pickTab('all')}><Icon n="box" />Tất cả sản phẩm</button>
          <button type="button" role="tab" aria-selected={tab === 'noi-bat'} onClick={() => pickTab('noi-bat')}><Icon n="star" />Nổi bật <span>{rows.filter((r) => Number(r.featured)).length}</span></button>
        </div>
        {/* Giữ cả hai tab để không mất bộ lọc và thứ tự đang xếp dở khi chuyển qua lại. */}
        <div role="tabpanel" hidden={tab !== 'all'}><ProductList rows={rows} labels={labels} onDelete={del} /></div>
        <div role="tabpanel" hidden={tab !== 'noi-bat'}>
          <FeaturedList rows={rows} onReload={load} onSaved={(ids) => setRows((p) => p && p.map((r) => {
            const k = ids.indexOf(Number(r.id)) + 1
            return { ...r, featured: k ? 1 : 0, featured_pos: k }
          }))} />
        </div>
      </> : <>
      {rows.length > 6 && (
        <div className="shop-bar">
          <input className="search" type="search" placeholder={`Tìm trong ${schema.title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm kiếm" />
        </div>
      )}
      <div className="tbl-wrap">
        <table className="adm-table">
          <thead><tr>{schema.list.map((c) => <th key={c.name}>{c.label}</th>)}<th style={{ width: 1 }}><span className="sr-only" style={{ position: 'absolute', left: -9999 }}>Thao tác</span></th></tr></thead>
          <tbody>
            {shown.map((r, i) => (
              <tr key={String(r.id)} className={r.visible === 0 ? 'off' : ''}>
                {schema.list.map((c, ci) => (
                  <td key={c.name}>{ci === 0 ? <Link className="rowlink" href={`/admin/${res}/${r.id}`}>{cell(r, c.name)}</Link> : cell(r, c.name)}</td>
                ))}
                <td className="actions">
                  <Link className="btn btn-ghost btn-sm" href={`/admin/${res}/${r.id}`} aria-label={`Sửa dòng ${i + 1}`}><Icon n="edit" />Sửa</Link>
                  <button className="btn btn-danger btn-sm" onClick={() => del(r)} aria-label={`Xoá dòng ${i + 1}`}><Icon n="trash" /></button>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={schema.list.length + 1}>
                {rows.length === 0
                  ? <Empty title={`Chưa có ${schema.one}`}><Link className="btn btn-primary btn-sm" href={`/admin/${res}/new`}><Icon n="plus" />Thêm {schema.one} đầu tiên</Link></Empty>
                  : <Empty icon="🔍" title="Không tìm thấy kết quả" />}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      </>}
    </>
  )
}
