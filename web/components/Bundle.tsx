'use client'

import Link from 'next/link'
import { useState } from 'react'
import { lineKey, useCart } from './Cart'
import { Icon } from './Icon'
import { useV, VariantSelect, type VLite } from './Variants'
import { formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'
import { thumbOf } from '@/lib/img'

export interface BItem { id: number; slug: string; name: string; icon: string; image: string; price: number; compare_price: number; digital: boolean; role: string; reason: string; vlist?: VLite[] }

function Thumb({ p, img }: { p: BItem; img?: string }) {
  const src = img || p.image
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={thumbOf(src)} alt={p.name} loading="lazy" /> : <Icon name={resolveIcon(p.icon) || 'box'} />
}

/** Chỉ một phân loại còn hàng → chọn sẵn. */
const only = (l?: VLite[]) => { const s = (l ?? []).filter((v) => v.in_stock); return s.length === 1 ? s[0].id : 0 }

/**
 * "Thường được mua cùng": món đang xem + các món bổ trợ (mạch/kit, vỏ in 3D, linh kiện, firmware trả phí).
 * Người mua bỏ tick món không cần, chọn phân loại ngay tại chỗ (món chính dùng phân loại đang chọn ở khung mua),
 * thấy ngay tổng tiền, thêm tất cả vào giỏ bằng một nút.
 */
export default function Bundle({ main, items, title = 'Thường được mua cùng' }: { main: BItem; items: BItem[]; title?: string }) {
  const { addMany, items: cart } = useCart()
  const vc = useV()
  const all = [main, ...items]
  const [on, setOn] = useState<Record<number, boolean>>(() => Object.fromEntries(all.map((p) => [p.id, true])))
  const [vsel, setVsel] = useState<Record<number, number>>(() => Object.fromEntries(items.map((p) => [p.id, only(p.vlist)])))
  const [done, setDone] = useState(false)
  const vOf = (p: BItem, i: number) => (!p.vlist?.length ? 0 : i === 0 ? (vc?.picked?.id ?? 0) : vsel[p.id] ?? 0)
  const vObj = (p: BItem, i: number) => p.vlist?.find((v) => v.id === vOf(p, i))
  const priceOf = (p: BItem, i: number) => vObj(p, i)?.price ?? p.price
  const picked = all.map((p, i) => ({ p, i })).filter(({ p }) => on[p.id])
  const need = picked.filter(({ p, i }) => p.vlist?.length && !vOf(p, i))
  const total = picked.reduce((s, { p, i }) => s + priceOf(p, i), 0)
  const saved = picked.reduce((s, { p, i }) => s + (vObj(p, i) ? 0 : Math.max(0, p.compare_price - p.price)), 0)
  const allIn = picked.length > 0 && !need.length && picked.every(({ p, i }) => cart.some((c) => lineKey(c.id, c.v) === lineKey(p.id, vOf(p, i))))
  return (
    <section className="bundle card" aria-labelledby="bundle-h">
      <h2 id="bundle-h"><Icon name="layers" /> {title}</h2>
      <div className="bundle-row">
        <ol className="bundle-pics" aria-hidden="true">
          {all.map((p, i) => <li key={p.id} className={on[p.id] ? '' : 'off'}><Thumb p={p} img={vObj(p, i)?.image} /></li>)}
        </ol>
        <ul className="bundle-list">
          {all.map((p, i) => {
            const v = vObj(p, i)
            const from = p.vlist?.length && !v && new Set(p.vlist.map((x) => x.price)).size > 1
            return (
              <li key={p.id}>
                <label>
                  <input type="checkbox" checked={!!on[p.id]} onChange={(e) => { setOn({ ...on, [p.id]: e.target.checked }); setDone(false) }} />
                  <span className="bl-main">
                    {i === 0 ? <b>Sản phẩm này: {p.name}</b> : <Link href={`/san-pham/${p.slug}`}><b>{p.name}</b></Link>}
                    {i > 0 && p.reason && <small>{p.reason}</small>}
                  </span>
                  <span className="bl-price">{from ? 'Từ ' : ''}{priceLabel(priceOf(p, i))}</span>
                </label>
                {!!p.vlist?.length && on[p.id] && (
                  <div className="bl-var">
                    <VariantSelect list={p.vlist} value={vOf(p, i)}
                      onChange={(id) => { setDone(false); if (i === 0) vc?.pickId(id); else setVsel({ ...vsel, [p.id]: id }) }} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        <div className="bundle-buy">
          <span className="muted small">Tổng {picked.length} món</span>
          <b className="bundle-total">{need.length ? 'Từ ' : ''}{formatVnd(total)}</b>
          {saved > 0 && <span className="small ok-t">Tiết kiệm {formatVnd(saved)}</span>}
          {allIn || done ? (
            <Link className="btn btn-primary btn-block" href="/gio-hang"><Icon name="check" /> Đã thêm — xem giỏ</Link>
          ) : (
            <button type="button" className="btn btn-primary btn-block" disabled={!picked.length || need.length > 0}
              onClick={() => { addMany(picked.map(({ p, i }) => ({ id: p.id, digital: p.digital, v: vOf(p, i) || undefined }))); setDone(true) }}>
              {need.length ? 'Chọn phân loại để thêm' : <><Icon name="cart" /> Thêm {picked.length} món vào giỏ</>}
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
