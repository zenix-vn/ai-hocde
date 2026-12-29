/**
 * Nội dung soạn bằng trình soạn thảo được lưu dạng HTML; nội dung cũ có thể là chữ thuần (xuống dòng bằng Enter).
 * Dùng được cả ở server lẫn trình duyệt.
 */
const TAG = /<\/?[a-z][^>]*>/i

/** Chữ thuần → HTML (giữ xuống dòng); đã là HTML thì giữ nguyên. */
export function toHtml(s: unknown): string {
  const v = String(s ?? '')
  if (!v || TAG.test(v)) return v
  return v.trim().replace(/&(?![a-z]+;|#\d+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/\r?\n/g, '<br>')
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', '#39': "'", '#10': ' ' }

/** HTML → chữ thuần, cho thẻ sản phẩm, mô tả SEO, ảnh chia sẻ. */
export function plainText(s: unknown): string {
  return String(s ?? '')
    .replace(/<\/?(p|div|br|li|ul|ol|h[1-6]|tr|td|th|blockquote|pre|table)\b[^>]*>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&(amp|lt|gt|quot|nbsp|#39|#10);/g, (_m, k: string) => ENT[k])
    .replace(/\s+/g, ' ')
    .trim()
}
