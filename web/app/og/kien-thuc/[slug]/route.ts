import { plainText } from '@/lib/rte'
import { api, type Row } from '@/lib/api'
import { ogCard } from '@/lib/og'

// Ảnh chia sẻ 1200×630 cho bài /kien-thuc/<slug> (og:image, twitter:image, ảnh trong schema TechArticle).
// Bài ẩn (bản nháp) không lộ tiêu đề: API trả 404 khi không có ?xem → vẽ thẻ chung.
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const d = await api<{ article: Row }>(`/api/kb/articles/${encodeURIComponent(slug)}`).catch(() => null)
  const a = d?.article
  if (!a) return ogCard({ kicker: 'Kiến thức', title: 'Kiến thức ESP32, linh kiện và tự build cho người mới' }, 300)
  return ogCard({ kicker: String(a.category_name || 'Kiến thức'), title: String(a.title), sub: plainText(a.summary) })
}
