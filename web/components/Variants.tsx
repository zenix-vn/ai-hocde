'use client'

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Row } from '@/lib/api'
import { formatVnd, priceLabel } from '@/lib/text'
import { AddToCart } from './Cart'
import { ShopeeButton } from './Shopee'
import { shopeeUrl } from '@/lib/shopee'
import { ProductImage } from './ProductCard'
import { thumbOf } from '@/lib/img'
import { openLightbox } from './Lightbox'
import { Icon } from './Icon'

export interface Variant { id: number; opt1: string; opt2: string; name: string; sku: string; price: number; compare_price: number; stock?: number; in_stock: boolean; image: string }

interface Ctx { variants: Variant[]; groups: { name: string; values: string[] }[]; sel: string[]; choose: (g: number, val: string) => void; pickId: (id: number) => void; picked: Variant | null }
const VCtx = createContext<Ctx | null>(null)

const uniq = (xs: string[]) => [...new Set(xs.filter(Boolean))]

/** Trạng thái chọn phân loại dùng chung cho ảnh (cột trái) và khung mua (cột phải) của trang sản phẩm. */
export function VariantScope({ p, variants, children }: { p: Row; variants: Variant[]; children: ReactNode }) {
  const groups = useMemo(() => [
    { name: String(p.opt1_name || 'Phân loại'), values: uniq(variants.map((v) => v.opt1)) },
    ...(p.opt2_name ? [{ name: String(p.opt2_name), values: uniq(variants.map((v) => v.opt2)) }] : []),
  ], [p.opt1_name, p.opt2_name, variants])
  // Chỉ một lựa chọn cho nhóm nào thì chọn sẵn nhóm đó.
  const [sel, setSel] = useState<string[]>(() => groups.map((g) => (g.values.length === 1 ? g.values[0] : '')))
  const picked = variants.find((v) => v.opt1 === sel[0] && (groups.length < 2 || v.opt2 === sel[1])) ?? null
  const choose = (g: number, val: string) => setSel((s) => s.map((x, i) => (i === g ? (x === val ? '' : val) : x)))
  const pickId = (id: number) => {
    const v = variants.find((x) => x.id === id)
    setSel(groups.map((_, i) => (v ? (i === 0 ? v.opt1 : v.opt2) : '')))
  }
  return <VCtx.Provider value={{ variants, groups, sel, choose, pickId, picked }}>{children}</VCtx.Provider>
}

/** Phân loại đang chọn ở trang sản phẩm (null nếu sản phẩm không có phân loại / ngoài VariantScope). */
export const useV = () => useContext(VCtx)

/**
 * Ảnh sản phẩm: ảnh lớn + dải ảnh nhỏ (ảnh chính, thư viện, ảnh các phân loại). Bấm ảnh nhỏ để xem;
 * chọn phân loại có ảnh riêng thì ảnh lớn đổi theo.
 */
export function ProductGallery({ p, images }: { p: Row; images: string[] }) {
  const c = useV()
  const all = useMemo(() => [...new Set([...images, ...(c?.variants ?? []).map((v) => v.image)].filter(Boolean))], [images, c?.variants])
  const [cur, setCur] = useState(all[0] ?? '')
  const pickedImg = c?.picked?.image
  useEffect(() => { if (pickedImg) setCur(pickedImg) }, [pickedImg])
  // Vuốt ngang trên ảnh lớn để xem ảnh trước / sau (điện thoại).
  const touch = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  if (!all.length) return <ProductImage p={p} size="lg" />
  const idx = Math.max(0, all.indexOf(cur))
  const go = (d: number) => setCur(all[(idx + d + all.length) % all.length])
  return (
    <div className="pgal">
      <a href={cur} target="_blank" rel="noopener" className="pgal-main" aria-label="Xem ảnh lớn"
        onTouchStart={(e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, moved: false } }}
        onTouchEnd={(e) => {
          const s = touch.current, t = e.changedTouches[0]
          if (!s || all.length < 2) return
          const dx = t.clientX - s.x, dy = t.clientY - s.y
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.3) { s.moved = true; go(dx < 0 ? 1 : -1) }
        }}
        onClick={(e) => {
          if (touch.current?.moved) { e.preventDefault(); touch.current = null; return }
          if (e.ctrlKey || e.metaKey || e.shiftKey) return // mở tab mới như link thường
          e.preventDefault()
          openLightbox(all.map((src, i) => ({ src, alt: all.length > 1 ? `${p.name} — ảnh ${i + 1}` : String(p.name) })), idx)
        }}>
        <ProductImage p={{ ...p, image: cur }} size="lg" />
        {all.length > 1 && <span className="pgal-count m-only" aria-hidden="true">{idx + 1}/{all.length}</span>}
      </a>
      {all.length > 1 && (
        <div className="pgal-thumbs" role="list">
          {all.map((u, i) => (
            <button key={u} type="button" role="listitem" className={u === cur ? 'on' : ''} aria-label={`Xem ảnh ${i + 1}`} aria-pressed={u === cur}
              onClick={() => { setCur(u); const v = c?.variants.find((x) => x.image === u); if (v && c && c.picked?.image !== u) c.pickId(v.id) }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbOf(u)} alt={`${p.name} — ảnh ${i + 1}`} loading="lazy" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * Chọn phân loại gọn (một ô chọn) cho các dòng mua kèm / mua chéo. Phân loại hết hàng không chọn được.
 * `value` = id phân loại hoặc 0.
 */
export interface VLite { id: number; name: string; price: number; in_stock: boolean; image?: string }
export function VariantSelect({ list, value, onChange, label = 'phân loại' }: { list: VLite[]; value: number; onChange: (id: number) => void; label?: string }) {
  const one = new Set(list.map((v) => v.price)).size === 1
  return (
    <select className="vsel" value={value || ''} aria-label={`Chọn ${label}`} onChange={(e) => onChange(Number(e.target.value) || 0)}>
      <option value="">Chọn {label}…</option>
      {list.map((v) => (
        <option key={v.id} value={v.id} disabled={!v.in_stock}>
          {v.name}{one ? '' : ` — ${formatVnd(v.price)}`}{v.in_stock ? '' : ' (hết hàng)'}
        </option>
      ))}
    </select>
  )
}

/** Giá + tồn + bộ chọn phân loại + nút thêm vào giỏ. `children` (mô tả ngắn) nằm giữa tồn kho và bộ chọn. */
export function VariantBuy({ p, children }: { p: Row; children?: ReactNode }) {
  const c = useV()
  if (!c) return null
  const { variants, groups, sel, choose, picked } = c
  const track = Number(p.track_stock) === 1
  const min = Math.min(...variants.map((v) => v.price)), maxP = Math.max(...variants.map((v) => v.price))
  const price = picked ? picked.price : min
  const cmp = picked ? picked.compare_price : 0
  const anyStock = variants.some((v) => v.in_stock)
  // Giá trị của nhóm g có dùng được với lựa chọn ở nhóm kia không (tồn tại / còn hàng).
  const match = (g: number, val: string) => variants.filter((v) => (g === 0 ? v.opt1 === val : v.opt2 === val) &&
    (groups.length < 2 || !sel[1 - g] || (g === 0 ? v.opt2 === sel[1] : v.opt1 === sel[0])))
  const missing = groups.filter((_, i) => !sel[i]).map((g) => g.name.toLowerCase())
  return (
    <>
      {(picked?.sku || p.sku) && <div className="muted">Mã: {picked?.sku || p.sku}</div>}
      <div className={`price${price <= 0 ? ' free' : ''}`}>
        <b>{picked || min === maxP ? priceLabel(price) : `${formatVnd(min)} – ${formatVnd(maxP)}`}</b>
        {cmp > price && <s>{formatVnd(cmp)}</s>}
        {cmp > price && price > 0 && <span className="price-off">-{Math.round((1 - price / cmp) * 100)}%</span>}
      </div>
      {Number(p.preorder) === 1 ? null : picked
        ? <p className={picked.in_stock ? 'stock ok' : 'stock out'}>
          {picked.in_stock ? <><Icon name="check-circle" /> {track && picked.stock !== undefined && picked.stock <= 5 ? `Chỉ còn ${picked.stock} sản phẩm` : 'Còn hàng'}</> : 'Phân loại này tạm hết hàng'}
        </p>
        : <p className={anyStock ? 'stock ok' : 'stock out'}>{anyStock ? <><Icon name="check-circle" /> Còn hàng</> : 'Hết hàng'}</p>}
      {children}
      <div className="vpick">
        {groups.map((g, gi) => (
          <fieldset key={g.name} className="vgroup">
            <legend>{g.name}{sel[gi] && <>: <b>{sel[gi]}</b></>}</legend>
            <div className="vchips">
              {g.values.map((val) => {
                const m = match(gi, val)
                const on = sel[gi] === val
                const img = gi === 0 ? m.find((v) => v.image)?.image : ''
                return (
                  <button key={val} type="button" aria-pressed={on} disabled={!m.length}
                    className={`vchip${on ? ' on' : ''}${m.length && !m.some((v) => v.in_stock) ? ' out' : ''}`}
                    title={m.length && !m.some((v) => v.in_stock) ? 'Tạm hết hàng' : undefined}
                    onClick={() => choose(gi, val)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {img && <img src={img} alt="" />}{val}
                  </button>
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>
      {missing.length > 0 && <p className="muted small vhint">Chọn {missing.join(' và ')} để thêm vào giỏ.</p>}
      <AddToCart id={Number(p.id)} pre={Number(p.preorder) === 1} big pick bar v={picked?.id} disabled={picked ? !picked.in_stock : !anyStock}
        outBar={shopeeUrl(p) ? <ShopeeButton p={p} className="btn btn-shopee main mbuy-main" /> : undefined} />
      <ShopeeButton p={p} main={picked ? !picked.in_stock : !anyStock} />
    </>
  )
}
