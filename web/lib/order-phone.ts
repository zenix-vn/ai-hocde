// Số điện thoại để mở trang đơn hàng: giữ trong sessionStorage của tab, KHÔNG đưa lên URL
// (URL đi vào lịch sử trình duyệt, log máy chủ và Google Analytics).
const key = (code: string) => `aihd-order-phone:${code.toUpperCase()}`

export function rememberOrderPhone(code: string, phone: string) {
  try { sessionStorage.setItem(key(code), phone.trim()) } catch {}
}

export function recallOrderPhone(code: string): string {
  try { return sessionStorage.getItem(key(code)) ?? '' } catch { return '' }
}

/** Link API trả về dạng /don-hang/<mã>?phone=… → tách số điện thoại ra khỏi link. */
export function splitOrderLink(link: string): { href: string; phone: string } {
  const u = new URL(link, 'https://ai.hocde.vn')
  const phone = u.searchParams.get('phone') ?? ''
  u.searchParams.delete('phone')
  return { href: u.pathname + u.search, phone }
}
