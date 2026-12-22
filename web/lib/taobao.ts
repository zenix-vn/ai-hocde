// Kiểu dữ liệu + hàm dùng chung cho "Nhập hàng Taobao" (API ở Go: server/taobao.go, /api/admin/taobao/…).

/** Dữ liệu thô extension gửi lên khi admin bấm "Gửi về ai.hocde" trên trang sản phẩm Taobao/Tmall. */
export interface TbRaw {
  url: string
  platform: string // taobao | tmall
  item_id: string
  shop: string
  title: string
  price_cny: number
  images: string[]
  desc_images: string[]
  attrs: [string, string][]
  props: { name: string; values: { name: string; image: string }[] }[]
  /** Mỗi SKU: tên giá trị theo đúng thứ tự props, giá (tệ), tồn kho bên Taobao. */
  skus: { vals: string[]; price: number; stock: number }[]
  note?: string
}

export interface TbImage { url: string; pick: boolean; orig?: string /* ảnh gốc khi url là ảnh đã sửa bằng AI */ }
export type ImgMode = 'translate' | 'remove'
export interface TbVariant {
  opt1: string; opt2: string
  opt1_cn: string; opt2_cn: string
  cost_cny: number
  price: number
  stock: number
  image: string
  pick: boolean
}

export type TbStatus = 'new' | 'translating' | 'ready' | 'approved' | 'error'

export interface TbDraft {
  id: number
  status: TbStatus
  error?: string
  created_at: string
  updated_at: string
  source: { platform: string; url: string; item_id: string; shop: string }
  /** Bản gốc tiếng Trung để đối chiếu khi sửa. */
  cn: { title: string; specs: [string, string][]; props: { name: string; values: string[] }[] }
  name: string
  slug: string
  summary: string
  body: string
  specs: string // mỗi dòng: Nhãn | Giá trị (giống cột specs của sản phẩm)
  icon: string
  cost_cny: number
  rate: number
  markup: number
  extra_vnd: number
  price: number
  compare_price: number
  stock: number
  track_stock: number
  weight: number
  category_id: string
  visible: number // trạng thái sản phẩm sau khi duyệt (0 = tạo ở dạng ẩn)
  images: TbImage[]
  desc_images: TbImage[]
  opt1_name: string
  opt2_name: string
  variants: TbVariant[]
  note: string
  product_id?: number
  ai?: { model: string; tokens: number; cost_usd: number; at: string }
}

/** Giá bán gợi ý (VND), làm tròn lên nghìn. */
export function suggestPrice(cny: number, rate: number, markup: number, extra = 0): number {
  if (!(cny > 0)) return 0
  return Math.ceil((cny * rate * (1 + markup / 100) + extra) / 1000) * 1000
}

export function slugify(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '')
}

export const STATUS_LABEL: Record<TbStatus, string> = { new: 'Chưa dịch', translating: 'Đang dịch…', ready: 'Chờ duyệt', approved: 'Đã duyệt', error: 'Lỗi dịch' }

/** Ảnh nhỏ của alicdn: thêm hậu tố kích thước để tải nhanh (ảnh gốc vẫn dùng khi duyệt). */
export function thumb(u: string, size = 160) {
  return /alicdn\.com/.test(u) && /\.(jpe?g|png)$/i.test(u) ? `${u}_${size}x${size}.jpg` : u
}

// Server cũ có thể trả null cho danh sách rỗng: đổi về [] trước khi dùng.
export function normDraft(d: TbDraft): TbDraft {
  return { ...d, images: d.images ?? [], desc_images: d.desc_images ?? [], variants: d.variants ?? [] }
}
