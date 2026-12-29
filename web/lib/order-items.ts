export interface OrderItem { name: string; variant?: string; qty: number }

const MAX = 40

/**
 * Tên ngắn của một món trong đơn, dùng ở danh sách đơn (admin). Vd.
 *   Developer Kit: màn hình 3.5" + ESP32 C3 + Vỏ sản phẩm → Kit 3.5"
 *   Vỏ hộp bộ KIT màn hình 2.4" + ESP32 — Đen / 2.4"      → Vỏ Kit 2.4" (Đen)
 */
export function shortItem({ name, variant = '' }: OrderItem): string {
  let s = name.trim()
  if (variant && s.endsWith(` — ${variant}`)) s = s.slice(0, -variant.length - 3)
  s = s.replace(/\s*\([^)]*\)/g, '').replace(/(\d)\s*inch\b/gi, '$1"')
    .replace(/^Developer Kit:\s*màn hình\s*/i, 'Kit ').replace(/^Vỏ hộp bộ KIT màn hình\s*/i, 'Vỏ Kit ')
  // Phần sau các dấu này là mô tả thêm; " + " cũng cắt để không lẫn với dấu "+" nối giữa các món.
  s = s.split(/ \+ | [—–-] |: |, | cho | kèm /)[0].trim() || name.trim()
  if (s.length > MAX) s = s.slice(0, MAX + 1).replace(/\s+\S*$/, '') + '…'
  const opts = variant.split(' / ').map((x) => x.trim()).filter((x) => x && !s.includes(x))
  return opts.length ? `${s} (${opts.join(', ')})` : s
}

/** Các món của đơn, nối bằng " + "; mua nhiều hơn một thì ghi ×số lượng. */
export const orderSummary = (items: OrderItem[]) =>
  items.map((i) => shortItem(i) + (Number(i.qty) > 1 ? ` ×${i.qty}` : '')).join(' + ')
/** Tên đầy đủ (hiện khi rê chuột). */
export const orderFull = (items: OrderItem[]) => items.map((i) => `${i.name} ×${i.qty}`).join('\n')
