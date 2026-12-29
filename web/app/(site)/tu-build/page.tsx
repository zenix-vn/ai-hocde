import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { KbNav } from '@/components/Kb'
import { BuildFinder } from '@/components/KbClient'
import { seoTitle } from '@/lib/seller'

type Meta = { goals: { value: string; label: string; n: number }[]; ai_on: boolean; build_title: string; build_lead: string; n_articles: number; n_lessons: number }

export async function generateMetadata(): Promise<Metadata> {
  const m = await api<Meta>('/api/kb/meta')
  return {
    title: seoTitle(m?.build_title || 'Tự build sản phẩm ESP32 cho người mới'),
    description: plainText(m?.build_lead) || 'Chưa biết bắt đầu từ đâu? Chọn thứ bạn muốn làm, trình độ và ngân sách — nhận công thức đủ linh kiện, sơ đồ nối và từng bước, hoặc để AI gợi ý theo ý tưởng riêng.',
    alternates: { canonical: '/tu-build' },
  }
}

export default async function Builder() {
  const [m, d, site] = await Promise.all([api<Meta>('/api/kb/meta'), api<{ builds: Row[] }>('/api/builds'), getSite()])
  const builds = d?.builds ?? []
  const steps = [
    { icon: 'layers', t: 'Chọn mục tiêu', d: 'Đồng hồ, đèn LED, trợ lý AI, màn hình dẫn đường…' },
    { icon: 'cart', t: 'Chuẩn bị linh kiện', d: 'Danh sách đủ món, giá tham khảo, mua ngay hàng có sẵn ở shop.' },
    { icon: 'download', t: 'Lắp & nạp firmware', d: 'Làm theo từng bước; nhiều sản phẩm nạp firmware ngay trên trình duyệt.' },
    { icon: 'chat', t: 'Kẹt chỗ nào, hỏi AI', d: 'Trợ lý AI trả lời bằng tiếng Việt, kể cả câu hỏi rất cơ bản.' },
  ]
  return (
    <main id="main">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tự build' }]} />
          <KbNav on="tu-build" lessons={Number(m?.n_lessons ?? 0)} />
          <h1>{m?.build_title || <>Tự build sản phẩm <span>đầu tiên</span></>}</h1>
          <RichText className="lead" html={m?.build_lead || 'Chưa biết gì về điện tử cũng làm được. Trả lời 3 câu hỏi để nhận công thức phù hợp — hoặc mô tả ý tưởng, AI sẽ gợi ý linh kiện và cách làm.'} />
          <ol className="kb-how">
            {steps.map((s, i) => (
              <li key={i}><span className="dd-ico"><Icon name={s.icon} /></span><span><b>{s.t}</b><small>{s.d}</small></span></li>
            ))}
          </ol>
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          <BuildFinder builds={builds} goals={(m?.goals ?? []).map(({ value, label, n }) => ({ value, label, n }))} aiOn={!!m?.ai_on} chatOn={site?.settings.chat_on === '1'} />
          {Number(m?.n_articles) > 0 && (
            <p className="muted kb-foot-note">Muốn hiểu thêm trước khi bắt tay? Đọc <Link href="/kien-thuc">các bài kiến thức cho người mới</Link> và <Link href="/linh-kien">thư viện linh kiện</Link>.</p>
          )}
        </div>
      </section>
    </main>
  )
}
