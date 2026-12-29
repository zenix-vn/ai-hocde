// Link sản phẩm kèm mã cộng tác viên, kiểu Shopee: /san-pham/<tên>-i.<mã CTV>.<id sản phẩm>
// next.config.ts chuyển link này về trang sản phẩm theo id, nên đổi slug thì link đã chia sẻ vẫn mở được.
const RE = /^(\/san-pham\/.+)-i\.(\d{5,12})\.(\d{1,9})\/?$/

export const ctvPath = (slug: string, id: number, code: string) => `/san-pham/${slug}-i.${code}.${id}`
/** Mã CTV nằm trong đường dẫn sản phẩm ('' = không có). */
export const ctvInPath = (path: string) => RE.exec(path)?.[2] ?? ''
/** Bỏ phần mã CTV: /san-pham/kit-i.12345678.5 → /san-pham/kit */
export const cleanPath = (path: string) => path.replace(RE, '$1')
