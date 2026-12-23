import { revalidatePath, revalidateTag } from 'next/cache'
import { API, API_TAG } from '@/lib/api'
import { clearGraph } from '@/lib/cross'

// Xoá cache trang công khai sau khi admin lưu (lib/client-api.ts gọi tự động).
// Route của Next được ưu tiên trước rewrite /api/* → Go; cookie phiên admin (Path=/api/admin) gửi kèm,
// nên hỏi Go /api/admin/me để chắc chắn là admin rồi mới xoá.
export async function POST(req: Request) {
  if (req.headers.get('x-requested-with') !== 'aihd') return Response.json({ error: 'Thiếu header.' }, { status: 403 })
  const me = await fetch(`${API}/api/admin/me`, { headers: { cookie: req.headers.get('cookie') ?? '' }, cache: 'no-store' }).catch(() => null)
  if (!me?.ok) return Response.json({ error: 'Chưa đăng nhập.' }, { status: 401 })
  revalidateTag(API_TAG, { expire: 0 }) // không phục vụ bản cũ nữa: lượt xem kế tiếp lấy dữ liệu mới
  revalidatePath('/', 'layout')
  clearGraph()
  return Response.json({ ok: true })
}
