import 'server-only'
import { cache } from 'react'

// Go Fiber API (gọi từ server component, cùng máy).
// Lúc `next build` (Docker) chưa gọi được http://api:8080 nên các trang tĩnh lấy dữ liệu qua BUILD_API_URL (vd. https://ai.hocde.vn).
const BUILD = process.env.NEXT_PHASE === 'phase-production-build'
export const API = (BUILD && process.env.BUILD_API_URL) || process.env.API_URL || 'http://127.0.0.1:8080'

/**
 * Cache dữ liệu công khai: giữ 60 giây (trang tĩnh/ISR làm mới nền theo nhịp này) và gắn tag "api".
 * Admin lưu bất cứ gì → /api/admin/xoa-cache xoá tag (app/api/admin/xoa-cache/route.ts) → khách thấy ngay.
 * Giá & tồn kho vẫn luôn được server tính lại ở giỏ hàng / thanh toán.
 */
export const API_TAG = 'api'
export const API_TTL = 60

export type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export interface MenuItem extends Row {
  label: string
  url: string
  hint?: string
  new_tab: number
  kind?: string
  children: MenuItem[]
}
export interface Site {
  settings: Record<string, string>
  menu: MenuItem[]
  /** Hộp quà + popup khuyến mãi đang chạy (null = tắt). */
  promo?: { gift: import('@/components/Promo').GiftConf | null; popup: import('@/components/Promo').PopupConf | null }
}

/** Lúc build có cả trăm trang gọi API qua internet: một lượt rớt mạng / 5xx là hỏng cả bản build → thử lại vài lần. Lúc chạy thật thì không. */
async function load(url: string): Promise<Response> {
  for (let left = BUILD ? 5 : 0; ; left--) {
    try {
      const res = await fetch(url, { next: { revalidate: API_TTL, tags: [API_TAG] } })
      if (res.status < 500 || left <= 0) return res
    } catch (e) { if (left <= 0) throw e }
    await new Promise((r) => setTimeout(r, (6 - left) * 1500))
  }
}

/** GET JSON từ API; 404 → null, lỗi khác → throw (Next hiển thị trang lỗi). */
export async function api<T = Row>(path: string): Promise<T | null> {
  const res = await load(API + path)
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`)
  return (await res.json()) as T
}

/** Tìm trong bài viết, bài học, công thức, linh kiện, trang hướng dẫn. Không lưu cache (từ khoá tuỳ ý); lỗi → null, trang tìm vẫn hiện sản phẩm và báo phần bài viết chưa tải được. */
export type ContentHits = Record<'articles' | 'lessons' | 'builds' | 'parts' | 'pages', Row[]>
export async function searchContent(q: string): Promise<ContentHits | null> {
  const none: ContentHits = { articles: [], lessons: [], builds: [], parts: [], pages: [] }
  if (!q) return none
  try {
    const res = await fetch(`${API}/api/search?q=${encodeURIComponent(q)}`, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
    return res.ok ? { ...none, ...((await res.json()) as ContentHits) } : null
  } catch { return null }
}

/**
 * Danh sách slug để dựng sẵn trang chi tiết lúc build (generateStaticParams). ĐỪNG trả mảng rỗng cho nhanh:
 * route không có trang nào dựng lúc build thì Next (≥16.3) tắt luôn việc tải trước của <Link> tới route đó,
 * khách bấm vào phải chờ server trả lời mới thấy trang.
 */
export async function buildSlugs(kind: 'products' | 'topics' | 'pages' | 'articles' | 'parts' | 'builds' | 'lessons', group = ''): Promise<{ slug: string }[]> {
  const rows = (await api<Record<string, Row[] | null>>('/api/sitemap'))?.[kind] ?? []
  const pre = group && `${group}/`
  return rows.map((r) => String(r.slug).replace(/^\//, '')).filter((s) => s.startsWith(pre)).map((s) => ({ slug: s.slice(pre.length) }))
}

/** Cài đặt + menu: layout, metadata và trang cùng gọi → chỉ đọc một lần mỗi lượt render. */
export const getSite = cache(() => api<Site>('/api/site'))
