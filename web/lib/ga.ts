import { ev } from './ev'

// Gửi sự kiện Google Analytics 4 (chỉ chạy khi site đã gắn gtag — admin nhập Measurement ID ở /admin/thong-ke).
type Gtag = (cmd: 'event', name: string, params?: Record<string, unknown>) => void

export function track(name: string, params?: Record<string, unknown>) {
  if (typeof window === 'undefined') return
  const g = (window as unknown as { gtag?: Gtag }).gtag
  if (typeof g === 'function') g('event', name, params)
  mirror(name, params ?? {})
}

/** Chép các sự kiện quan trọng sang nhật ký first-party (thống kê trong trang quản trị, không phụ thuộc GA). */
function mirror(name: string, p: Record<string, unknown>) {
  const items = (p.items ?? []) as { item_id?: string; quantity?: number }[]
  switch (name) {
    case 'shopee_click':
      ev('shopee', { t: 'product', id: Number(p.item_id) || undefined })
      break
    case 'add_to_cart':
      for (const it of items) ev('cart', { t: 'product', id: Number(it.item_id) || undefined, n: it.quantity ?? 1 })
      break
    case 'begin_checkout':
      ev('checkout', { n: Number(p.value) || 0 })
      break
    case 'build_ai':
      ev('build_ai', { l: String(p.goal ?? '').slice(0, 100) })
      break
    case 'ai_chat_open': case 'ai_chat_question': case 'gift_open': case 'promo_popup_view': case 'promo_popup_click':
      ev(name, { n: Number(p.popup_id ?? p.turn) || 0 })
      break
    case 'gift_win':
      ev(name, { l: String(p.gift_name ?? '') })
      break
  }
}

export interface GaLine { id: number | string; name?: string; price?: number; qty?: number; variant?: string }

/** Dạng items chuẩn thương mại điện tử GA4 (giá VND). */
export const gaItems = (lines: GaLine[]) =>
  lines.map((l) => ({ item_id: String(l.id), item_name: l.name, price: l.price, quantity: l.qty ?? 1, item_variant: l.variant || undefined }))
