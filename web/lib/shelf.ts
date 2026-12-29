/** Số sản phẩm trên lưới trang chủ. */
export const HOME_SHELF = 8

type P = { featured?: unknown; featured_pos?: unknown; in_stock?: unknown }
const n = (v: unknown) => Number(v) || 0

/**
 * Lưới sản phẩm trang chủ: sản phẩm nổi bật theo đúng thứ tự đã xếp ở Quản trị → Sản phẩm → Nổi bật (kể cả đang hết hàng,
 * chưa xếp thì đứng cuối nhóm), còn chỗ thì điền sản phẩm khác, còn hàng trước.
 * `list` đã theo thứ tự cửa hàng; sort ổn định nên giữ thứ tự đó khi bằng nhau.
 */
export function homeShelf<T extends P>(list: T[]): T[] {
  const pos = (p: T) => n(p.featured_pos) || Number.MAX_SAFE_INTEGER
  const feat = list.filter((p) => n(p.featured)).sort((a, b) => pos(a) - pos(b))
  const rest = list.filter((p) => !n(p.featured)).sort((a, b) => n(b.in_stock) - n(a.in_stock))
  return [...feat, ...rest].slice(0, HOME_SHELF)
}
