'use client'

import Link from 'next/link'
import { useState } from 'react'
import { affPrice, formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'
import { thumbOf } from '@/lib/img'
import { Icon } from './Icon'
import { AddMini } from './Cart'
import { VariantSelect, type VLite } from './Variants'

export interface Item { id: number; slug: string; name: string; icon: string; image: string; price: number; compare_price?: number; in_stock: number; digital: boolean; affiliate?: boolean; role: string; reason: string; variants?: number; vlist?: VLite[] }

/** Một dòng gợi ý gọn: ảnh/icon · tên + lý do (+ chọn phân loại) · giá · nút thêm. */
export function CrossRow({ p, fallbackIcon = 'box' }: { p: Item; fallbackIcon?: string }) {
  const list = p.vlist ?? []
  const [v, setV] = useState(() => { const s = list.filter((x) => x.in_stock); return s.length === 1 ? s[0].id : 0 })
  const cur = list.find((x) => x.id === v)
  const img = cur?.image || p.image
  const from = list.length > 0 && !cur && new Set(list.map((x) => x.price)).size > 1
  return (
    <div className="xrow">
      <Link href={`/san-pham/${p.slug}`} className="xrow-img" tabIndex={-1} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img ? <img src={thumbOf(img)} alt={p.name} loading="lazy" /> : <Icon name={resolveIcon(p.icon) || fallbackIcon} />}
      </Link>
      <div className="xrow-main">
        <Link href={`/san-pham/${p.slug}`}><b>{p.name}</b></Link>
        {list.length > 0 && !p.affiliate ? <VariantSelect list={list} value={v} onChange={setV} /> : <small>{p.reason}</small>}
      </div>
      <div className="xrow-price">
        <b className={(cur?.price ?? p.price) <= 0 ? 'free' : ''}>{from ? 'Từ ' : ''}{(p.affiliate ? affPrice : priceLabel)(cur?.price ?? p.price)}</b>
        {!cur && !p.affiliate && (p.compare_price ?? 0) > p.price && <s>{formatVnd(p.compare_price!)}</s>}
      </div>
      <AddMini id={p.id} aff={p.affiliate} digital={p.digital} disabled={!p.in_stock} v={v || undefined}
        variants={list.length ? 0 : p.variants} need={list.length > 0 && !v} href={`/san-pham/${p.slug}`} />
    </div>
  )
}
