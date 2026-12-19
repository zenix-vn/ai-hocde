/** Tìm kiếm tiếng Việt không dấu: "dong ho" khớp "Đồng hồ". Dùng được cả ở server lẫn trình duyệt. */

export function plain(html: string | null | undefined): string {
  return String(html ?? '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()
}

export function norm(s: string | null | undefined): string {
  return plain(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
}

/** Mọi từ trong câu tìm phải xuất hiện trong ít nhất một trường. */
export function matches(q: string, fields: (string | null | undefined)[]): boolean {
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fields.map(norm).join(' · ')
  return words.every((w) => hay.includes(w))
}
