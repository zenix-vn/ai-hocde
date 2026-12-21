// Gửi sự kiện Google Analytics 4 (chỉ chạy khi site đã gắn gtag — admin nhập Measurement ID ở /admin/thong-ke).
type Gtag = (cmd: 'event', name: string, params?: Record<string, unknown>) => void

export function track(name: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined') return
  const g = (window as unknown as { gtag?: Gtag }).gtag
  if (typeof g === 'function') g('event', name, params)
}

export interface GaLine { id: number | string; name?: string; price?: number; qty?: number; variant?: string }

/** Dạng items chuẩn thương mại điện tử GA4 (giá VND). */
export const gaItems = (lines: GaLine[]) =>
  lines.map((l) => ({ item_id: String(l.id), item_name: l.name, price: l.price, quantity: l.qty ?? 1, item_variant: l.variant || undefined }))
