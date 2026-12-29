/*
 * Cờ "trình duyệt này đã đăng nhập quản trị". Cookie phiên là HttpOnly và chỉ gửi tới /api/admin nên trang khách
 * không tự biết được; nhờ cờ này mà khách thường không phải gọi thừa /api/admin/me.
 * Cờ chỉ để quyết định có hỏi server hay không — quyền thật luôn do server kiểm tra.
 */
export const ADMIN_FLAG = 'aihd_admin'

export const hasAdminFlag = () => { try { return localStorage.getItem(ADMIN_FLAG) === '1' } catch { return false } }
export function setAdminFlag(on: boolean) {
  try { if (on) localStorage.setItem(ADMIN_FLAG, '1'); else localStorage.removeItem(ADMIN_FLAG) } catch { /* trình duyệt chặn lưu */ }
}

/** Tin nhắn từ khung sửa nhanh (/admin/sua-nhanh/…, trong iframe) gửi ra trang khách. */
export type QuickMsg = { aihdQuick: 'dirty' | 'visible'; on: boolean } | { aihdQuick: 'write' | 'purged' | 'close' }
