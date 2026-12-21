import Link from 'next/link'
import type { Row } from '@/lib/api'
import { formatVnd, priceLabel } from '@/lib/text'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { Icon } from './Icon'
import { AddMini } from './Cart'
import ProductCard from './ProductCard'

// Không import lib/cross (server-only) để component dùng được cả trong giỏ hàng (client).
type Role = 'kit' | 'board' | 'device' | 'case' | 'part' | 'firmware' | 'software' | 'other'
export const ROLE_UI: Record<Role, { many: string; icon: string }> = {
  kit: { many: 'Bộ kit trọn gói', icon: 'box' },
  device: { many: 'Sản phẩm hoàn thiện', icon: 'sparkle' },
  board: { many: 'Mạch', icon: 'board' },
  case: { many: 'Vỏ & phụ kiện in 3D', icon: 'cube' },
  part: { many: 'Linh kiện & phụ kiện', icon: 'chip' },
  firmware: { many: 'Firmware', icon: 'download' },
  software: { many: 'Phần mềm', icon: 'terminal' },
  other: { many: 'Sản phẩm khác', icon: 'box' },
}

export interface Item { id: number; slug: string; name: string; icon: string; image: string; price: number; compare_price?: number; in_stock: number; digital: boolean; role: string; reason: string; variants?: number }
export interface Group { role: string; items: Item[] }

/** Một dòng gợi ý gọn: ảnh/icon · tên + lý do · giá · nút thêm. */
export function CrossRow({ p }: { p: Item }) {
  return (
    <div className="xrow">
      <Link href={`/san-pham/${p.slug}`} className="xrow-img" tabIndex={-1} aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {p.image ? <img src={p.image} alt="" loading="lazy" /> : <Icon name={resolveIcon(p.icon) || ROLE_UI[p.role as Role]?.icon || 'box'} />}
      </Link>
      <div className="xrow-main">
        <Link href={`/san-pham/${p.slug}`}><b>{p.name}</b></Link>
        <small>{p.reason}</small>
      </div>
      <div className="xrow-price">
        <b className={p.price <= 0 ? 'free' : ''}>{p.variants ? 'Từ ' : ''}{priceLabel(p.price)}</b>
        {(p.compare_price ?? 0) > p.price && <s>{formatVnd(p.compare_price!)}</s>}
      </div>
      <AddMini id={p.id} digital={p.digital} disabled={!p.in_stock} variants={p.variants} href={`/san-pham/${p.slug}`} />
    </div>
  )
}

/**
 * Khung "phần cứng cho firmware này" — đặt ngay dưới nút nạp ở trang mạch/firmware,
 * và "Hoàn thiện bộ của bạn" trong giỏ hàng. Chia nhóm: kit → mạch → vỏ in 3D → linh kiện.
 */
export function CrossPanel({ groups, title, lead, id }: { groups: Group[]; title: string; lead?: string; id?: string }) {
  if (!groups.length) return null
  return (
    <section className="xpanel" id={id} aria-label={title}>
      <div className="xpanel-h">
        <span className="flash-ico"><Icon name="cart" /></span>
        <div><b>{title}</b>{lead && <small>{lead}</small>}</div>
      </div>
      {groups.map((g) => (
        <div key={g.role} className="xgroup">
          <p className="dl-h"><Icon name={ROLE_UI[g.role as Role]?.icon || 'box'} /> {ROLE_UI[g.role as Role]?.many ?? 'Sản phẩm'}</p>
          {g.items.map((p) => <CrossRow key={p.id} p={p} />)}
        </div>
      ))}
    </section>
  )
}

/** Firmware chạy được trên phần cứng đang xem / trong giỏ: bấm là tới trang nạp. */
export function FirmwareList({ fws, title = 'Firmware chạy trên sản phẩm này', compact }: { fws: Row[]; title?: string; compact?: boolean }) {
  if (!fws.length) return null
  return (
    <section className={`xfw${compact ? ' compact' : ''}`} aria-label={title}>
      <h2 className={compact ? 'dl-h' : 'finder-h'}>{compact ? <><Icon name="bolt" /> {title}</> : title}</h2>
      <div className="xfw-list">
        {fws.map((f) => {
          const paid = Number(f.gated) && Number(f.sale_price) > 0
          return (
            <Link key={f.id} href={`/mach/${f.board_slug}?fw=${f.slug}`} className="xfw-item">
              <span className="dd-ico"><Icon name={resolveIcon(f.icon) || 'chip'} /></span>
              <span className="xfw-main">
                <b>{splitLabel(f.name).text}</b>
                <small>v{f.version} · {splitLabel(f.board_name).text}</small>
              </span>
              <span className={`xfw-tag${paid ? '' : ' free'}`}>{paid ? formatVnd(Number(f.sale_price)) : f.manifest ? 'Nạp miễn phí' : 'Miễn phí'}</span>
              <Icon name="chevron-right" />
            </Link>
          )
        })}
      </div>
    </section>
  )
}

/** Lưới sản phẩm liên quan, mỗi vai trò một hàng có tiêu đề (dễ quét hơn một lưới trộn lẫn). */
export function RelatedGroups({ groups, title = 'Sản phẩm liên quan' }: { groups: { role: string; items: Row[] }[]; title?: string }) {
  if (!groups.length) return null
  // Ít món: một lưới chung (nhãn danh mục đã có trên thẻ) thay vì nhiều hàng lẻ một thẻ.
  const total = groups.reduce((n, g) => n + g.items.length, 0)
  if (total <= 4) return (
    <section className="xrel" aria-label={title}>
      <div className="sec-head"><h2>{title}</h2></div>
      <div className="grid g4">{groups.flatMap((g) => g.items).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
  return (
    <section className="xrel" aria-label={title}>
      <div className="sec-head"><h2>{title}</h2></div>
      {groups.map((g) => (
        <div key={g.role} className="xrel-g">
          <h3><Icon name={ROLE_UI[g.role as Role]?.icon || 'box'} /> {ROLE_UI[g.role as Role]?.many ?? 'Sản phẩm'}</h3>
          <div className="grid g4">{g.items.map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </div>
      ))}
    </section>
  )
}
