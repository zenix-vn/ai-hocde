'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useCart } from './Cart'
import { Icon } from './Icon'
import { formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'

export interface BItem { id: number; slug: string; name: string; icon: string; image: string; price: number; compare_price: number; digital: boolean; role: string; reason: string }

function Thumb({ p }: { p: BItem }) {
  // eslint-disable-next-line @next/next/no-img-element
  return p.image ? <img src={p.image} alt="" loading="lazy" /> : <Icon name={resolveIcon(p.icon) || 'box'} />
}

/**
 * "Thường được mua cùng": món đang xem + các món bổ trợ (mạch/kit, vỏ in 3D, linh kiện, firmware trả phí).
 * Người mua bỏ tick món không cần, thấy ngay tổng tiền, thêm tất cả vào giỏ bằng một nút.
 */
export default function Bundle({ main, items, title = 'Thường được mua cùng' }: { main: BItem; items: BItem[]; title?: string }) {
  const { addMany, items: cart } = useCart()
  const all = [main, ...items]
  const [on, setOn] = useState<Record<number, boolean>>(() => Object.fromEntries(all.map((p) => [p.id, true])))
  const [done, setDone] = useState(false)
  const picked = all.filter((p) => on[p.id])
  const total = picked.reduce((s, p) => s + p.price, 0)
  const saved = picked.reduce((s, p) => s + Math.max(0, p.compare_price - p.price), 0)
  const allIn = picked.length > 0 && picked.every((p) => cart.some((c) => c.id === p.id))
  return (
    <section className="bundle card" aria-labelledby="bundle-h">
      <h2 id="bundle-h"><Icon name="layers" /> {title}</h2>
      <div className="bundle-row">
        <ol className="bundle-pics" aria-hidden="true">
          {all.map((p) => <li key={p.id} className={on[p.id] ? '' : 'off'}><Thumb p={p} /></li>)}
        </ol>
        <ul className="bundle-list">
          {all.map((p, i) => (
            <li key={p.id}>
              <label>
                <input type="checkbox" checked={!!on[p.id]} onChange={(e) => { setOn({ ...on, [p.id]: e.target.checked }); setDone(false) }} />
                <span className="bl-main">
                  {i === 0 ? <b>Sản phẩm này: {p.name}</b> : <Link href={`/san-pham/${p.slug}`}><b>{p.name}</b></Link>}
                  {i > 0 && p.reason && <small>{p.reason}</small>}
                </span>
                <span className="bl-price">{priceLabel(p.price)}</span>
              </label>
            </li>
          ))}
        </ul>
        <div className="bundle-buy">
          <span className="muted small">Tổng {picked.length} món</span>
          <b className="bundle-total">{formatVnd(total)}</b>
          {saved > 0 && <span className="small ok-t">Tiết kiệm {formatVnd(saved)}</span>}
          {allIn || done ? (
            <Link className="btn btn-primary btn-block" href="/gio-hang"><Icon name="check" /> Đã thêm — xem giỏ</Link>
          ) : (
            <button type="button" className="btn btn-primary btn-block" disabled={!picked.length}
              onClick={() => { addMany(picked.map((p) => ({ id: p.id, digital: p.digital }))); setDone(true) }}>
              <Icon name="cart" /> Thêm {picked.length} món vào giỏ
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
