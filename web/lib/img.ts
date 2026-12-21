/** Ảnh nhỏ tạo kèm khi tải ảnh sản phẩm (chỉ ảnh trong /uploads/sp/ mới có): /uploads/sp/a/b.jpg → /uploads/sp/a/b.t.jpg */
export function thumbOf(url: string | null | undefined): string {
  const u = String(url ?? '')
  if (!u.startsWith('/uploads/sp/')) return u
  const i = u.lastIndexOf('.')
  return i > 0 ? `${u.slice(0, i)}.t${u.slice(i)}` : u
}
