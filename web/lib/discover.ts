import type { MenuItem, Row } from './api'
import { CAT_ICON, GOAL_ICON, KIND_ICON, LEVEL_SHORT } from '@/components/Kb'
import { resolveIcon, splitLabel } from './icons'
import { thumbOf } from './img'
import { isAff } from './shopee'
import { affPrice, priceLabel } from './text'

/** Dải "Khám phá" đầu trang chủ: gom hướng dẫn, công thức, kiến thức, sản phẩm, firmware về một kiểu thẻ. */
export type DiscKind = 'huong-dan' | 'tu-build' | 'kien-thuc' | 'san-pham' | 'firmware'
export interface DiscItem { k: DiscKind; href: string; tag: string; title: string; meta: string; icon: string; img?: string }

const text = (v: unknown) => splitLabel(String(v ?? '')).text
const join = (...v: (string | false | 0 | null | undefined)[]) => v.filter(Boolean).join(' · ')

export function discoverPool(d: { menu: MenuItem[]; builds: Row[]; articles: Row[]; parts: Row[]; products: Row[]; latest: Row[]; boards: Row[] }): DiscItem[] {
  const out: DiscItem[] = []
  // Bài hướng dẫn: lấy theo menu (admin tự sắp), bỏ link trùng.
  for (const m of d.menu.flatMap((x) => [...x.children, x])) {
    const href = m.url.replace(/\/$/, '')
    if (!href.startsWith('/huong-dan/') || out.some((x) => x.href === href)) continue
    out.push({ k: 'huong-dan', href, tag: 'Hướng dẫn', title: text(m.label), meta: 'Làm theo từng bước', icon: 'book' })
  }
  for (const b of d.builds) out.push({
    k: 'tu-build', href: `/tu-build/${b.slug}`, tag: 'Tự build', title: text(b.title), icon: resolveIcon(b.icon) || GOAL_ICON[b.goal] || 'cube', img: thumbOf(b.cover) || undefined,
    meta: join(LEVEL_SHORT[b.level], b.minutes > 0 && `${b.minutes} phút`, b.n_items > 0 && `${b.n_items} linh kiện`),
  })
  for (const a of d.articles) out.push({
    k: 'kien-thuc', href: `/kien-thuc/${a.slug}`, tag: 'Kiến thức', title: text(a.title), icon: resolveIcon(a.icon) || CAT_ICON[a.category] || 'book', img: thumbOf(a.cover) || undefined,
    meta: join(a.level_name, a.minutes > 0 && `${a.minutes} phút đọc`),
  })
  for (const p of d.parts) out.push({
    k: 'kien-thuc', href: `/linh-kien/${p.slug}`, tag: 'Linh kiện', title: text(p.name), icon: resolveIcon(p.icon) || KIND_ICON[p.kind] || 'chip', meta: 'Cách dùng & nối dây',
  })
  for (const p of d.products) {
    if (!p.in_stock) continue
    const from = Number(p.variant_count) > 0 && Number(p.price_max) > Number(p.price)
    out.push({
      k: 'san-pham', href: `/san-pham/${p.slug}`, tag: 'Sản phẩm', title: text(p.name), icon: resolveIcon(p.icon) || 'box', img: thumbOf(p.image) || undefined,
      meta: isAff(p) ? affPrice(p.price) : (from ? 'Từ ' : '') + priceLabel(p.price),
    })
  }
  for (const f of d.latest) out.push({
    k: 'firmware', href: `/mach/${f.board_slug}?fw=${f.slug}`, tag: 'Firmware mới', title: text(f.name), icon: resolveIcon(f.icon) || 'bolt', meta: `v${f.version} · Nạp ngay`,
  })
  for (const b of d.boards) if (b.n > 0) out.push({
    k: 'firmware', href: `/mach/${b.slug}`, tag: 'Firmware', title: text(b.name), icon: resolveIcon(b.icon) || 'board', meta: `${b.n} firmware · Nạp ngay`,
  })
  return out
}
