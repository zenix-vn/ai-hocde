/** Tách văn bản nhiều dòng "a | b | c" thành các cột (bỏ dòng trống và dòng bắt đầu bằng #). */
export function lines(text: string | undefined | null, cols: number): string[][] {
  const out: string[][] = []
  for (const raw of (text ?? '').split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith('#')) continue
    const parts = line.split('|')
    const head = parts.slice(0, cols - 1).map((s) => s.trim())
    const tail = parts.slice(cols - 1).join('|').trim() // cột cuối giữ nguyên dấu |
    const row = [...head, tail]
    while (row.length < cols) row.push('')
    out.push(row)
  }
  return out
}

export function dateVN(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(ymd)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ymd
}

/** Chỉ cho phép http(s), đường dẫn tương đối hoặc #anchor. */
export function safeUrl(u: string): string {
  const s = (u ?? '').trim()
  return s === '' || /^(https?:\/\/|\/|#)/i.test(s) ? s : '#'
}

/** Thời gian có hàng của hàng đặt trước. Quản trị chỉ gõ số ("10", "6-8") thì hiểu là số ngày. */
export function preorderWhen(note?: string): string {
  const s = (note ?? '').trim().replace(/\.$/, '')
  const m = /^(\d+)(?:\s*[-–]\s*(\d+))?(?:\s*ngày)?$/i.exec(s)
  return m ? `Dự kiến có hàng sau khoảng ${m[1]}${m[2] ? `–${m[2]}` : ''} ngày kể từ khi đặt` : s
}

export const formatVnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`
/** Giá hiển thị trên thẻ/trang sản phẩm: 0đ = Miễn phí. */
export const priceLabel = (n: number) => (n <= 0 ? 'Miễn phí' : formatVnd(n))
/** Giá hàng affiliate: chỉ là giá tham khảo, 0 = không ghi giá (không phải miễn phí). */
export const affPrice = (n: number) => (n <= 0 ? 'Giá trên Shopee' : `~${formatVnd(n)}`)
