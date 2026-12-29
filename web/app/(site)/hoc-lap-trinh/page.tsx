import { plainText } from '@/lib/rte'
import Link from 'next/link'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { KbNav } from '@/components/Kb'
import { AskAI, BuildItems } from '@/components/KbClient'
import { CourseProgress, LessonNo } from '@/components/Lesson'
import { abs } from '@/lib/seller'
import { orgRef } from '@/lib/brand'
import '../../learn.css'

type Chapter = { slug: string; name: string; desc: string; lessons: Row[] }
type Data = { chapters: Chapter[]; n: number; minutes: number; kit: { items: Row[]; shop_total: number; est_total: number } }
type SP = Promise<{ xem?: string }>

const DESC = 'Khoá lập trình ESP32 bằng tiếng Việt cho học sinh STEM và người mới: từ nháy LED tới thiết bị IoT hoàn chỉnh, có sơ đồ nối dây, mã nguồn và bài tập.'

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const d = (await searchParams).xem ? null : await api<Data>('/api/lessons')
  return {
    title: 'Học lập trình ESP32 cho người mới và học sinh STEM', description: DESC, alternates: { canonical: '/hoc-lap-trinh' },
    robots: d?.n ? undefined : { index: false, follow: true }, // chưa có bài nào hiện, hoặc đang xem trước
  }
}

export default async function Course({ searchParams }: { searchParams: SP }) {
  const { xem = '' } = await searchParams
  const qs = xem ? `?xem=${encodeURIComponent(xem)}` : ''
  const [d, site] = await Promise.all([api<Data>(`/api/lessons${qs}`), getSite()])
  const chapters = d?.chapters ?? []
  const flat = chapters.flatMap((c) => c.lessons)
  const no = new Map(flat.map((l, i) => [String(l.slug), i + 1]))
  const ld = flat.length && !xem ? {
    '@context': 'https://schema.org', '@type': 'Course', name: 'Lập trình ESP32 cho người mới', description: DESC, inLanguage: 'vi',
    url: abs('/hoc-lap-trinh'), provider: orgRef, isAccessibleForFree: true, educationalLevel: 'Beginner',
    offers: { '@type': 'Offer', price: 0, priceCurrency: 'VND', category: 'Free' },
    hasCourseInstance: { '@type': 'CourseInstance', courseMode: 'Online', courseWorkload: `PT${d?.minutes ?? 0}M` },
    syllabusSections: chapters.map((c) => ({ '@type': 'Syllabus', name: c.name, description: c.desc })),
  } : null
  return (
    <main id="main">
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Học lập trình' }]} />
          <KbNav on="hoc-lap-trinh" lessons={flat.length} />
          <h1>Học lập trình <span>ESP32</span> từ con số 0</h1>
          <p className="lead">Dành cho học sinh STEM và người mới tập làm đồ IoT. Mỗi bài có sơ đồ nối dây, chương trình chạy được, cách sửa lỗi và thử thách để tự làm.</p>
          {flat.length > 0 && <>
            <div className="kb-facts lg">
              <span><Icon name="book" /> {flat.length} bài</span>
              <span><Icon name="clock" /> Khoảng {Math.max(1, Math.round(Number(d?.minutes ?? 0) / 60))} giờ</span>
              <span><Icon name="check" /> Không cần hàn</span>
              <span><Icon name="gift" /> Miễn phí</span>
            </div>
            <CourseProgress lessons={flat.map((l) => ({ slug: String(l.slug), title: String(l.title) }))} qs={qs} />
          </>}
        </div>
      </div>

      <section className="tight">
        <div className="wrap">
          {!flat.length && <div className="card empty">Các bài học đang được biên soạn. Trong lúc chờ, bạn xem <Link href="/kien-thuc">bài kiến thức</Link> hoặc <Link href="/tu-build">tự build sản phẩm</Link> nhé.</div>}
          {chapters.map((c, i) => (
            <section key={c.slug} className="ls-chap" aria-labelledby={`chuong-${c.slug}`}>
              <div className="ls-chap-h">
                <small>Chương {i + 1}</small>
                <h2 id={`chuong-${c.slug}`}>{c.name}</h2>
                <p>{c.desc}</p>
              </div>
              <ol className="ls-list">
                {c.lessons.map((l) => (
                  <li key={l.slug}>
                    <Link href={`/hoc-lap-trinh/${l.slug}${qs}`} className="card ls-row">
                      <LessonNo slug={String(l.slug)} n={no.get(String(l.slug)) ?? 0} />
                      <span className="ls-row-t"><b>{l.title}</b><small>{plainText(l.summary)}</small></span>
                      <span className="ls-row-m">{l.minutes} phút{!Number(l.visible) && ' · đang ẩn'}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      </section>

      {(d?.kit.items.length ?? 0) > 0 && d && (
        <section className="tight" id="linh-kien">
          <div className="wrap">
            <div className="sec-head"><h2>Linh kiện cho cả khoá</h2><p>Danh sách gộp từ mọi bài, dùng lại từ bài này sang bài khác. Bạn có thể mua dần: ba bài đầu chỉ cần mạch, breadboard, một LED và một điện trở.</p></div>
            <BuildItems items={d.kit.items} shopTotal={d.kit.shop_total} estTotal={d.kit.est_total} />
          </div>
        </section>
      )}

      {flat.length > 0 && (
        <section className="tight">
          <div className="wrap grid kb-cta">
            <div className="card kb-cta-card">
              <span className="ico"><Icon name="chip" /></span>
              <h3>Chưa có linh kiện?</h3>
              <p>Các bài về đèn, nút và núm vặn thử được trên mạch mô phỏng Wokwi ngay trong trình duyệt. Thêm linh kiện, nối như sơ đồ rồi dán mã của bài vào.</p>
              <p><a className="btn btn-ghost btn-sm" href="https://wokwi.com/projects/new/esp32" target="_blank" rel="noopener">Mở Wokwi <Icon name="external" /></a></p>
            </div>
            <div className="card kb-cta-card">
              <span className="ico"><Icon name="chat" /></span>
              <h3>Bị kẹt ở đâu đó?</h3>
              <p>Mô tả hiện tượng hoặc dán dòng báo lỗi, nhớ ghi bạn đang học bài mấy.</p>
              {site?.settings.chat_on === '1' && <p><AskAI q="Mình đang học lập trình ESP32 và gặp vấn đề: " label="Hỏi trợ lý AI" /></p>}
            </div>
          </div>
        </section>
      )}
    </main>
  )
}
