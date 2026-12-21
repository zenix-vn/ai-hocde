import 'server-only'

// Go Fiber API (gọi từ server component, cùng máy).
const API = process.env.API_URL ?? 'http://127.0.0.1:8080'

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

/** GET JSON từ API; 404 → null, lỗi khác → throw (Next hiển thị trang lỗi). */
export async function api<T = Row>(path: string): Promise<T | null> {
  const res = await fetch(API + path, { cache: 'no-store' })
  if (res.status === 404) return null
  if (!res.ok) throw new Error(`API ${path}: ${res.status}`)
  return (await res.json()) as T
}

export const getSite = () => api<Site>('/api/site')
