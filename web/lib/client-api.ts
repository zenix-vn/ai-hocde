// fetch phía trình duyệt tới /api (cùng origin, Next chuyển tiếp sang Go).
export class ApiError extends Error {
  constructor(message: string, public status: number, public data?: unknown) { super(message) }
}

export async function call<T = unknown>(path: string, init: RequestInit & { json?: unknown; admin?: boolean } = {}): Promise<T> {
  const headers = new Headers(init.headers)
  let body = init.body
  if (init.json !== undefined) { headers.set('Content-Type', 'application/json'); body = JSON.stringify(init.json) }
  if (init.admin) headers.set('X-Requested-With', 'aihd') // chống CSRF: server chỉ nhận request ghi có header này
  let res: Response
  try { res = await fetch(path, { ...init, headers, body, credentials: 'same-origin' }) }
  catch { throw new ApiError('Không kết nối được máy chủ, vui lòng thử lại.', 0) }
  const ct = res.headers.get('content-type') ?? ''
  const data = ct.includes('json') ? await res.json() : null
  if (res.status === 401 && path.startsWith('/api/admin') && !path.endsWith('/login')) window.dispatchEvent(new Event('admin-401'))
  if (!res.ok) throw new ApiError((data as { error?: string } | null)?.error ?? `Lỗi ${res.status}`, res.status, data)
  return data as T
}
