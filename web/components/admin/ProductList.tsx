'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { formatVnd } from '@/lib/text'
import { thumbOf } from '@/lib/img'
import { Icon as SiteIcon } from '@/components/Icon'
import { Empty, Icon } from './ui'

/*
 * Danh sách sản phẩm trong trang quản trị: ảnh chính to rõ, giá/tồn kho tính cả phân loại,
 * lọc nhanh theo trạng thái + danh mục, chuyển Lưới (xem ảnh) / Danh sách (gọn, nhiều dòng).
 */

export type Row = Record<string, unknown>
type View = 'grid' | 'list'
type Filter = 'all' | 'on' | 'off' | 'out' | 'low' | 'pre'

const VIEW_KEY = 'aihd_adm_pview'
export const n = (v: unknown) => Number(v) || 0
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()

/** Tồn kho hiển thị: sản phẩm số / đặt trước / không theo dõi / số lượng (cộng cả phân loại). */
export function stockOf(r: Row): { label: string; tone: 'ok' | 'low' | 'out' | 'mute' | 'pre'; qty: number | null } {
  if (n(r.firmware_id) > 0) return { label: 'Sản phẩm số', tone: 'mute', qty: null }
  if (n(r.preorder)) return { label: n(r.deposit) ? `Đặt trước · cọc ${formatVnd(n(r.deposit))}` : 'Hàng đặt trước', tone: 'pre', qty: null }
  if (!n(r.track_stock)) return { label: 'Không giới hạn', tone: 'mute', qty: null }
  const q = n(r.variant_count) ? n(r.v_stock) : n(r.stock)
  if (q <= 0) return { label: 'Hết hàng', tone: 'out', qty: 0 }
  return { label: `Còn ${q}`, tone: q <= 5 ? 'low' : 'ok', qty: q }
}

export function Price({ r }: { r: Row }) {
  const vc = n(r.variant_count)
  const lo = vc ? n(r.v_min) : n(r.price)
  const hi = vc ? n(r.v_max) : lo
  const cmp = n(r.compare_price)
  if (lo <= 0 && hi <= 0) return <span className="pl-price free">Miễn phí</span>
  return (
    <span className="pl-price">
      <b>{hi > lo ? <>{formatVnd(lo)} – {formatVnd(hi)}</> : formatVnd(lo)}</b>
      {!vc && cmp > lo && <s>{formatVnd(cmp)}</s>}
    </span>
  )
}

export function Thumb({ r, big }: { r: Row; big?: boolean }) {
  const img = String(r.image || '')
  if (img) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className="pl-img" src={big ? img : thumbOf(img)} alt="" loading="lazy" draggable={false} />
  }
  return <span className="pl-img ph" aria-hidden="true"><SiteIcon name={String(r.icon || 'box')} size={big ? 56 : 28} /></span>
}

function Badges({ r }: { r: Row }) {
  const off = n(r.compare_price) > n(r.price) && n(r.price) > 0 && !n(r.variant_count) ? Math.round((1 - n(r.price) / n(r.compare_price)) * 100) : 0
  return (
    <>
      {!n(r.visible) && <span className="pl-tag hid">Đang ẩn</span>}
      {n(r.preorder) > 0 && <span className="pl-tag pre">Đặt trước</span>}
      {n(r.featured) > 0 && <span className="pl-tag feat">Nổi bật</span>}
      {n(r.firmware_id) > 0 && <span className="pl-tag fw">Firmware</span>}
      {!!r.shopee_url && !n(r.firmware_id) && <span className="pl-tag">{r.shopee_mode === 'affiliate' ? 'Affiliate' : 'Shopee'}</span>}
      {off > 0 && <span className="pl-tag sale">−{off}%</span>}
    </>
  )
}

export default function ProductList({ rows, labels, onDelete }: {
  rows: Row[]; labels: Record<string, Record<string, string>>; onDelete: (r: Row) => void
}) {
  const [view, setView] = useState<View>('grid')
  const [q, setQ] = useState('')
  const [f, setF] = useState<Filter>('all')
  const [cat, setCat] = useState('')
  useEffect(() => { const v = localStorage.getItem(VIEW_KEY); if (v === 'grid' || v === 'list') setView(v) }, [])
  const pickView = (v: View) => { setView(v); localStorage.setItem(VIEW_KEY, v) }

  const cats = labels.category_id ?? {}
  // danh mục trống: nhãn rỗng (không dùng nhãn “— (chưa phân loại) —” của ô chọn)
  const catOf = (r: Row) => (r.category_id ? cats[String(r.category_id)] ?? '' : '')

  const test: Record<Filter, (r: Row) => boolean> = {
    all: () => true,
    on: (r) => !!n(r.visible),
    off: (r) => !n(r.visible),
    out: (r) => stockOf(r).tone === 'out',
    low: (r) => stockOf(r).tone === 'low',
    pre: (r) => !!n(r.preorder),
  }
  const FILTERS: { k: Filter; label: string }[] = [
    { k: 'all', label: 'Tất cả' }, { k: 'on', label: 'Đang bán' }, { k: 'off', label: 'Đang ẩn' },
    { k: 'out', label: 'Hết hàng' }, { k: 'low', label: 'Sắp hết' }, { k: 'pre', label: 'Đặt trước' },
  ]
  const usedCats = useMemo(() => {
    const ids = new Set(rows.map((r) => String(r.category_id ?? '')))
    return Object.entries(cats).filter(([id]) => id && ids.has(id))
  }, [rows, cats])

  const shown = useMemo(() => {
    const s = fold(q.trim())
    return rows.filter((r) => test[f](r)
      && (!cat || String(r.category_id ?? '') === cat)
      && (!s || fold(`${r.name} ${r.sku ?? ''} ${r.slug ?? ''} ${catOf(r)}`).includes(s)))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, q, f, cat])

  const actions = (r: Row) => (
    <div className="pl-act">
      <Link className="btn btn-ghost btn-sm" href={`/admin/products/${r.id}`}><Icon n="edit" />Sửa</Link>
      {!!r.slug && <a className="btn btn-ghost btn-sm pl-icon" href={`/san-pham/${r.slug}/`} target="_blank" rel="noopener" title="Xem trên website" aria-label={`Xem ${r.name} trên website`}><Icon n="ext" /></a>}
      <button type="button" className="btn btn-danger btn-sm pl-icon" onClick={() => onDelete(r)} title="Xoá" aria-label={`Xoá ${r.name}`}><Icon n="trash" /></button>
    </div>
  )

  return (
    <>
      <div className="pl-bar">
        <label className="pl-search">
          <Icon n="search" />
          <input type="search" placeholder="Tìm theo tên, SKU, danh mục…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm sản phẩm" />
        </label>
        {usedCats.length > 0 && (
          <select className="pl-cat" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Lọc theo danh mục">
            <option value="">Mọi danh mục</option>
            {usedCats.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        )}
        <div className="pl-view" role="group" aria-label="Kiểu hiển thị">
          <button type="button" aria-pressed={view === 'grid'} onClick={() => pickView('grid')} title="Lưới ảnh"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" /></svg>Lưới</button>
          <button type="button" aria-pressed={view === 'list'} onClick={() => pickView('list')} title="Danh sách"><Icon n="menu" />Danh sách</button>
        </div>
      </div>
      <div className="pl-chips" role="group" aria-label="Lọc theo trạng thái">
        {FILTERS.map(({ k, label }) => {
          const c = rows.filter(test[k]).length
          if (k !== 'all' && c === 0) return null
          return <button key={k} type="button" className={`pl-chip${f === k ? ' on' : ''} k-${k}`} aria-pressed={f === k} onClick={() => setF(k)}>{label} <span>{c}</span></button>
        })}
      </div>

      {shown.length === 0 ? (
        <div className="card">{rows.length === 0
          ? <Empty title="Chưa có sản phẩm"><Link className="btn btn-primary btn-sm" href="/admin/products/new"><Icon n="plus" />Thêm sản phẩm đầu tiên</Link></Empty>
          : <Empty icon="🔍" title="Không có sản phẩm phù hợp" />}</div>
      ) : view === 'grid' ? (
        <div className="pl-grid">
          {shown.map((r) => {
            const st = stockOf(r)
            return (
              <article key={String(r.id)} className={`pl-card${n(r.visible) ? '' : ' off'}`}>
                <Link className="pl-media" href={`/admin/products/${r.id}`} tabIndex={-1} aria-hidden="true">
                  <Thumb r={r} big />
                  <span className="pl-tags"><Badges r={r} /></span>
                  {n(r.variant_count) > 0 && <span className="pl-vc">{n(r.variant_count)} phân loại</span>}
                </Link>
                <div className="pl-body">
                  <Link className="pl-name" href={`/admin/products/${r.id}`}>{String(r.name)}</Link>
                  <div className="pl-meta">{catOf(r) || <i>Chưa có danh mục</i>}{!!r.sku && <> · <code>{String(r.sku)}</code></>}</div>
                  <div className="pl-row"><Price r={r} /><span className={`pl-stock ${st.tone}`}>{st.label}</span></div>
                  {actions(r)}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <div className="tbl-wrap">
          <table className="adm-table pl-table">
            <thead><tr><th>Sản phẩm</th><th>Danh mục</th><th>Giá</th><th>Tồn kho</th><th style={{ width: 1 }}><span className="sr-only">Thao tác</span></th></tr></thead>
            <tbody>
              {shown.map((r) => {
                const st = stockOf(r)
                return (
                  <tr key={String(r.id)} className={n(r.visible) ? '' : 'off'}>
                    <td>
                      <Link className="pl-cell" href={`/admin/products/${r.id}`}>
                        <Thumb r={r} />
                        <span>
                          <b>{String(r.name)}</b>
                          <span className="pl-line">{!!r.sku && <code>{String(r.sku)}</code>}{n(r.variant_count) > 0 && <span className="muted">{n(r.variant_count)} phân loại</span>}<Badges r={r} /></span>
                        </span>
                      </Link>
                    </td>
                    <td>{catOf(r) || <span className="muted">Chưa có danh mục</span>}</td>
                    <td><Price r={r} /></td>
                    <td><span className={`pl-stock ${st.tone}`}>{st.label}</span></td>
                    <td>{actions(r)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
