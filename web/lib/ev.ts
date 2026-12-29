// Nhật ký hành vi first-party (lưu ở server của site, phục vụ thống kê trong trang quản trị).
// Khách được nhận diện bằng cookie aihd_vid ngẫu nhiên (không chứa thông tin cá nhân). Gửi theo lô bằng sendBeacon.

export interface Ev { k: string; p?: string; r?: string; t?: string; id?: number; l?: string; n?: number }

const COOKIE = 'aihd_vid'
let queue: Ev[] = []
let timer: ReturnType<typeof setTimeout> | null = null

function vid(): string {
  const m = document.cookie.match(/(?:^|;\s*)aihd_vid=([A-Za-z0-9_-]{12,40})/)
  if (m) return m[1]
  const b = new Uint8Array(12)
  crypto.getRandomValues(b)
  const v = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')
  document.cookie = `${COOKIE}=${v}; path=/; max-age=${60 * 60 * 24 * 730}; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`
  return v
}

/** Bỏ các sự kiện chưa gửi (khách vừa tắt theo dõi). */
export function dropQueue() { queue = []; if (timer) { clearTimeout(timer); timer = null } }

export function flush() {
  if (timer) { clearTimeout(timer); timer = null }
  if (!queue.length) return
  const body = JSON.stringify({ vid: vid(), ev: queue.splice(0, 20) })
  const ok = typeof navigator.sendBeacon === 'function' && navigator.sendBeacon('/api/ev', new Blob([body], { type: 'text/plain' }))
  if (!ok) fetch('/api/ev', { method: 'POST', body, keepalive: true, credentials: 'same-origin' }).catch(() => {})
  if (queue.length) flush()
}

/** Ghi một sự kiện; p (trang đang xem) mặc định là đường dẫn hiện tại. */
export function ev(k: string, x: Omit<Ev, 'k'> = {}) {
  if (typeof window === 'undefined') return
  if (navigator.webdriver) return
  if (/(?:^|;\s*)aihd_np=1/.test(document.cookie)) return // khách đã tắt theo dõi (components/ForYou.tsx)
  queue.push({ k, p: location.pathname + location.search, ...x })
  if (queue.length >= 10) flush()
  else if (!timer) timer = setTimeout(flush, 1500)
}

if (typeof window !== 'undefined') {
  addEventListener('pagehide', flush)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush() })
}
