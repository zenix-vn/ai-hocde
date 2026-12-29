/** Tìm kiếm tiếng Việt không dấu: "dong ho" khớp "Đồng hồ". Dùng được cả ở server lẫn trình duyệt. */
import { plainText } from './rte'

export function plain(html: string | null | undefined): string {
  return plainText(html)
}

export function norm(s: string | null | undefined): string {
  return plain(s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
}

/** "wifi", "Wi-Fi", "wi fi" là một từ. */
const oneWifi = (s: string) => s.replace(/wi[-\s]fi/g, 'wifi')

/** Mọi từ trong câu tìm phải xuất hiện trong ít nhất một trường. */
export function matches(q: string, fields: (string | null | undefined)[]): boolean {
  const words = oneWifi(norm(q)).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = oneWifi(fields.map(norm).join(' · '))
  return words.every((w) => hay.includes(w))
}
