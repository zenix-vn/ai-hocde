'use client'

import { plainText } from '@/lib/rte'
import Link from 'next/link'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Row } from '@/lib/api'
import { affPrice, formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'
import { thumbOf } from '@/lib/img'
import { AddonContext } from './addonCtx'
import { AddMini } from './Cart'
import { Icon } from './Icon'
import { VariantSelect, type VLite } from './Variants'

type Pick = { on: boolean; v: number }
interface Ctx { sel: Record<number, Pick>; set: (id: number, p: Partial<Pick>) => void }
const Sel = createContext<Ctx | null>(null)

const vlist = (a: Row): VLite[] => ((a.variants ?? []) as Row[]).map((v) => ({ id: Number(v.id), name: String(v.name), price: Number(v.price), in_stock: !!v.in_stock, image: String(v.image ?? '') }))
const onlyOne = (l: VLite[]) => { const s = l.filter((v) => v.in_stock); return s.length === 1 ? s[0].id : 0 }

/** Bọc cột mua hàng: giữ các món mua kèm đang tick (kèm phân loại) cho cả khối "Mua kèm" và nút "Thêm vào giỏ". */
export function AddonScope({ addons, children }: { addons: Row[]; children: ReactNode }) {
  const [sel, setSel] = useState<Record<number, Pick>>(() => Object.fromEntries(addons.map((a) => [Number(a.id), { on: false, v: onlyOne(vlist(a)) }])))
  const value = useMemo(() => {
    const on = addons.filter((a) => sel[Number(a.id)]?.on)
    const needV = (a: Row) => Number(a.variant_count) > 0
    return {
      picked: on.filter((a) => !needV(a) || sel[Number(a.id)].v).map((a) => ({ id: Number(a.id), v: sel[Number(a.id)].v || undefined, digital: Number(a.firmware_id) > 0 })),
      pending: on.filter((a) => needV(a) && !sel[Number(a.id)].v).length,
      clear: () => setSel((s) => Object.fromEntries(Object.entries(s).map(([k, x]) => [k, { ...x, on: false }]))),
    }
  }, [addons, sel])
  return (
    <AddonContext.Provider value={value}>
      <Sel.Provider value={{ sel, set: (id, p) => setSel((s) => ({ ...s, [id]: { ...(s[id] ?? { on: false, v: 0 }), ...p } })) }}>{children}</Sel.Provider>
    </AddonContext.Provider>
  )
}

/**
 * "Mua kèm": món admin chọn cho sản phẩm (phụ kiện, vỏ hộp, phần mềm, firmware, sản phẩm khác…) và các món
 * chọn sản phẩm này làm mua kèm (hai chiều), nằm ngay dưới nút mua.
 * `tick`: tick chọn rồi thêm cùng sản phẩm chính; không tick (sản phẩm chính là firmware) thì mỗi dòng có nút thêm riêng.
 * Món có phân loại: chọn ngay trong dòng (chọn là tự tick).
 */
export function AddonList({ addons, tick = true }: { addons: Row[]; tick?: boolean }) {
  const c = useContext(Sel)
  if (!addons.length || !c) return null
  const rows = addons.map((a) => {
    const id = Number(a.id), list = vlist(a), s = c.sel[id] ?? { on: false, v: 0 }
    const cur = list.find((v) => v.id === s.v)
    return { a, id, list, s, cur, price: cur?.price ?? Number(a.price) }
  })
  const chosen = rows.filter((r) => r.s.on)
  const sum = chosen.reduce((n, r) => n + r.price, 0)
  const waiting = chosen.filter((r) => r.list.length && !r.cur)
  return (
    <div className="addons" role="group" aria-labelledby="addons-h">
      <h2 id="addons-h"><Icon name="layers" /> Mua kèm</h2>
      <ul>
        {rows.map(({ a, id, list, s, cur, price }) => {
          const href = `/san-pham/${a.slug}`
          const out = !Number(a.in_stock)
          const aff = Number(a.affiliate) === 1
          const img = cur?.image || a.image
          const from = list.length > 0 && !cur && new Set(list.map((v) => v.price)).size > 1
          const body = <>
            <span className="ad-img">{img
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={thumbOf(img)} alt={String(a.name)} loading="lazy" />
              : <Icon name={resolveIcon(a.icon) || 'box'} />}</span>
            <span className="ad-main"><b>{a.name}</b>{a.summary && <small>{plainText(a.summary)}</small>}</span>
            <span className="ad-price">
              <b>{from ? 'Từ ' : price > 0 && tick && !aff ? '+' : ''}{(aff ? affPrice : priceLabel)(price)}</b>
              {!cur && !aff && Number(a.compare_price) > Number(a.price) && <s>{formatVnd(Number(a.compare_price))}</s>}
            </span>
          </>
          const pick = list.length > 0 && !out && !aff && (
            <div className={`ad-var${tick && s.on && !cur ? ' need' : ''}`}>
              <VariantSelect list={list} value={s.v} onChange={(v) => c.set(id, tick ? { v, on: v ? true : s.on } : { v })} />
            </div>
          )
          return (
            <li key={id} className={s.on ? 'on' : ''}>
              <div className="ad-top">
                {tick && !out && !aff ? (
                  <label>
                    <input type="checkbox" checked={s.on} onChange={() => c.set(id, { on: !s.on })} />
                    {body}
                  </label>
                ) : (
                  <div className="ad-row">
                    {tick && <span className="ad-gap" aria-hidden="true" />}
                    {body}
                    {!tick || out || aff ? <AddMini id={id} aff={aff} href={href} digital={Number(a.firmware_id) > 0} disabled={out} v={s.v || undefined} need={list.length > 0 && !s.v} /> : null}
                  </div>
                )}
                <Link href={href} className="ad-more" aria-label={`Xem ${a.name}`}><Icon name="chevron-right" /></Link>
              </div>
              {pick}
            </li>
          )
        })}
      </ul>
      {tick && chosen.length > 0 && (
        <p className="ad-sum">
          {waiting.length
            ? <>Chọn phân loại cho <b>{waiting.map((r) => r.a.name).join(', ')}</b> để thêm cùng.</>
            : <>Đã chọn {chosen.length} món mua kèm{sum > 0 && <> · <b>+{formatVnd(sum)}</b></>} — thêm cùng khi bấm “Thêm vào giỏ”.</>}
        </p>
      )}
    </div>
  )
}
