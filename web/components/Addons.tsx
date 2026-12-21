'use client'

import Link from 'next/link'
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'
import type { Row } from '@/lib/api'
import { formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'
import { AddonContext } from './addonCtx'
import { AddMini } from './Cart'
import { Icon } from './Icon'

interface Ctx { sel: Record<number, boolean>; toggle: (id: number) => void }
const Sel = createContext<Ctx | null>(null)

/** Bọc cột mua hàng: giữ danh sách món mua kèm đang tick cho cả khối "Mua kèm" và nút "Thêm vào giỏ". */
export function AddonScope({ addons, children }: { addons: Row[]; children: ReactNode }) {
  const [sel, setSel] = useState<Record<number, boolean>>({})
  const value = useMemo(() => ({
    picked: addons.filter((a) => sel[Number(a.id)]).map((a) => ({ id: Number(a.id), digital: Number(a.firmware_id) > 0 })),
    clear: () => setSel({}),
  }), [addons, sel])
  return (
    <AddonContext.Provider value={value}>
      <Sel.Provider value={{ sel, toggle: (id) => setSel((s) => ({ ...s, [id]: !s[id] })) }}>{children}</Sel.Provider>
    </AddonContext.Provider>
  )
}

/**
 * "Mua kèm": món admin chọn cho sản phẩm (phụ kiện, vỏ hộp, phần mềm, firmware, sản phẩm khác…), nằm ngay dưới nút mua.
 * `tick`: tick chọn rồi thêm cùng sản phẩm chính; không tick (sản phẩm chính là firmware) thì mỗi dòng có nút thêm riêng.
 * Món có phân loại không tick được — dẫn sang trang của nó để chọn loại.
 */
export function AddonList({ addons, tick = true }: { addons: Row[]; tick?: boolean }) {
  const c = useContext(Sel)
  if (!addons.length) return null
  const sum = addons.filter((a) => c?.sel[Number(a.id)]).reduce((n, a) => n + Number(a.price), 0)
  const n = addons.filter((a) => c?.sel[Number(a.id)]).length
  return (
    <div className="addons" role="group" aria-labelledby="addons-h">
      <h2 id="addons-h"><Icon name="layers" /> Mua kèm</h2>
      <ul>
        {addons.map((a) => {
          const id = Number(a.id), href = `/san-pham/${a.slug}`
          const vars = Number(a.variant_count) > 0, out = !Number(a.in_stock)
          const canTick = tick && !vars && !out
          const thumb = a.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={a.image} alt="" loading="lazy" />
            : <Icon name={resolveIcon(a.icon) || 'box'} />
          const body = <>
            <span className="ad-img">{thumb}</span>
            <span className="ad-main"><b>{a.name}</b>{a.summary && <small>{a.summary}</small>}</span>
            <span className="ad-price">
              <b>{vars && Number(a.price_max) > Number(a.price) ? 'Từ ' : Number(a.price) > 0 ? '+' : ''}{priceLabel(Number(a.price))}</b>
              {Number(a.compare_price) > Number(a.price) && <s>{formatVnd(Number(a.compare_price))}</s>}
            </span>
          </>
          return (
            <li key={id} className={c?.sel[id] ? 'on' : ''}>
              {canTick ? (
                <label>
                  <input type="checkbox" checked={!!c?.sel[id]} onChange={() => c?.toggle(id)} />
                  {body}
                </label>
              ) : (
                <div className="ad-row">
                  {tick && <span className="ad-gap" aria-hidden="true" />}
                  {body}
                  {vars || !tick || out
                    ? <AddMini id={id} digital={Number(a.firmware_id) > 0} disabled={out} variants={vars ? 1 : 0} href={href} />
                    : null}
                </div>
              )}
              <Link href={href} className="ad-more" aria-label={`Xem ${a.name}`}><Icon name="chevron-right" /></Link>
            </li>
          )
        })}
      </ul>
      {tick && n > 0 && <p className="ad-sum">Đã chọn {n} món mua kèm{sum > 0 && <> · <b>+{formatVnd(sum)}</b></>} — thêm cùng khi bấm “Thêm vào giỏ”.</p>}
    </div>
  )
}
