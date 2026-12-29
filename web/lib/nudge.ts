import { call } from './client-api'
import { cleanPath } from './ctv-link'
import { ev } from './ev'

/*
 * Quy tắc chung cho lời mời đăng nhập / vào nhóm Facebook (components/Nudge.tsx).
 *  - Bấm tắt một lời mời → ẩn các lời mời 14 ngày. Đã bấm vào nhóm → không mời vào nhóm nữa.
 *  - Ghi nhật ký nudge_view / nudge_click / nudge_close, nhãn "vị trí|loại" (loại: account | group).
 *  - Việc khách định làm trước khi đăng nhập (lưu đơn, theo dõi firmware) giữ trong sessionStorage để làm tiếp khi quay lại.
 */
export type NudgeKind = 'account' | 'group' | 'cart' | 'follow' | 'product'
export interface NudgeMe { user: { email: string; name: string; ctv_code?: string } | null; google: boolean }
export type Intent = { k: 'order'; code: string } | { k: 'follow'; id: number }

const OFF = 'aihd_nudge_off', JOINED = 'aihd_joined', INTENT = 'aihd_intent'
export const DAY = 86400000

// Trình duyệt chặn lưu trữ (chế độ riêng tư, webview) → coi như chưa có gì, không làm hỏng trang.
export const store = {
  get(k: string, s: 'local' | 'session' = 'local') { try { return window[`${s}Storage`].getItem(k) } catch { return null } },
  set(k: string, v: string, s: 'local' | 'session' = 'local') { try { window[`${s}Storage`].setItem(k, v) } catch { /* bỏ qua */ } },
  del(k: string, s: 'local' | 'session' = 'local') { try { window[`${s}Storage`].removeItem(k) } catch { /* bỏ qua */ } },
}

export const snoozed = () => Date.now() - Number(store.get(OFF) || 0) < 14 * DAY
export const snooze = () => store.set(OFF, String(Date.now()))
export const joined = () => store.get(JOINED) === '1'
export const setJoined = () => store.set(JOINED, '1')

export const nudgeEv = (what: 'view' | 'click' | 'close', place: string, kind: NudgeKind) => ev(`nudge_${what}`, { l: `${place}|${kind}` })

// Mỗi loại lời mời trong thẻ: thấy 3 lần mà không bấm → nghỉ 30 ngày, nhường chỗ cho loại khác.
const TIRED = 'aihd_nudge_n'
type Count = Partial<Record<NudgeKind, { n: number; at: number }>>
const counts = (): Count => { try { return JSON.parse(store.get(TIRED) || '{}') ?? {} } catch { return {} } }
export function shown(k: NudgeKind) { const c = counts(); c[k] = { n: (tired(k) ? 0 : freshCount(c, k)) + 1, at: Date.now() }; store.set(TIRED, JSON.stringify(c)) }
export function acted(k: NudgeKind) { const c = counts(); delete c[k]; store.set(TIRED, JSON.stringify(c)) }
export const tired = (k: NudgeKind) => freshCount(counts(), k) >= 3
const freshCount = (c: Count, k: NudgeKind) => (c[k] && Date.now() - c[k]!.at < 30 * DAY ? c[k]!.n : 0)

let mePromise: Promise<NudgeMe> | null = null
/** Tài khoản hiện tại; hỏi server một lần mỗi lần tải trang. */
export function getMe(): Promise<NudgeMe> {
  mePromise ??= call<NudgeMe>('/api/account/me').catch(() => { mePromise = null; return { user: null, google: false } })
  return mePromise
}

export function setIntent(i: Intent) { store.set(INTENT, JSON.stringify({ ...i, at: Date.now() }), 'session') }
/** Lấy (và xoá) việc đang dở nếu khớp; quá 15 phút thì bỏ. */
export function takeIntent(match: (i: Intent) => boolean): boolean {
  try {
    const i = JSON.parse(store.get(INTENT, 'session') || 'null') as (Intent & { at: number }) | null
    if (!i || !match(i)) return false
    store.del(INTENT, 'session')
    return Date.now() - i.at < 15 * 60000
  } catch { return false }
}

/** Link đăng nhập rồi quay lại đúng trang này (chỉ giữ tham số cần thiết, bỏ fbclid…). */
export function loginHere(): string {
  const keep = new URLSearchParams()
  const q = new URLSearchParams(location.search)
  for (const k of ['fw', 'phone']) { const v = q.get(k); if (v) keep.set(k, v) }
  const s = keep.toString()
  return `/api/account/login?next=${encodeURIComponent(cleanPath(location.pathname) + (s ? `?${s}` : ''))}`
}

/** Trình duyệt nhúng trong Facebook, Zalo…: Google thường từ chối đăng nhập ở đây. */
export const inAppBrowser = (ua: string) => /FBAN|FBAV|FB_IAB|Instagram|Zalo|\bLine\/|MicroMessenger|TikTok|musical_ly|Bytedance|; wv\)/i.test(ua)
