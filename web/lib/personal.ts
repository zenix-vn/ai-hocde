import { call } from './client-api'
import { dropQueue } from './ev'

/** Gợi ý riêng (server/personal.go). Khách tắt được: cookie aihd_np=1 → không gửi nhật ký, server không đọc lịch sử. */
export interface PCard { id: number; slug: string; name: string; icon: string; image: string; card_image?: string; price: number; price_max?: number; compare_price: number; affiliate: number; variant_count: number; preorder: number; in_stock: number; reason?: string; why?: string }
export interface Personal {
  personal: boolean; seg: 'new' | 'shopper' | 'maker' | 'buyer'
  items: PCard[]; recent: PCard[]; resume: PCard | null; fw: { id: number; name: string; following: boolean } | null
}

const NP = 'aihd_np'
export const personalOff = () => typeof document !== 'undefined' && /(?:^|;\s*)aihd_np=1/.test(document.cookie)
export function setPersonalOff(off: boolean) {
  document.cookie = `${NP}=${off ? 1 : ''}; path=/; max-age=${off ? 63072000 : 0}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
}

export const getPersonal = (q: { ctx?: string; x?: number[]; n?: number; recent?: boolean }) => {
  const s = new URLSearchParams()
  if (q.ctx) s.set('ctx', q.ctx)
  if (q.x?.length) s.set('x', [...new Set(q.x)].slice(0, 60).join(','))
  if (q.recent) s.set('recent', '1')
  s.set('n', String(q.n ?? 4))
  return call<Personal>(`/api/personal?${s}`)
}

/** Ngừng ghi trước, rồi xoá ở server và bỏ mã khách trên máy. Lỗi thì trả lại trạng thái cũ. */
export async function stopPersonal() {
  dropQueue()
  setPersonalOff(true)
  try { await call('/api/personal/clear', { method: 'POST', headers: { 'X-Requested-With': 'aihd' } }) }
  catch (e) { setPersonalOff(false); throw e }
  document.cookie = 'aihd_vid=; path=/; max-age=0'
}
