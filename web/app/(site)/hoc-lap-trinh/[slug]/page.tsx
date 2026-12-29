import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, rich } from '@/lib/icons'
import { highlightCpp } from '@/lib/cpp'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { EditTarget } from '@/components/QuickEdit'
import { PreviewBar, rowsOf } from '@/components/Kb'
import { AskAI, BuildItems } from '@/components/KbClient'
import { YouTube } from '@/components/Client'
import { CodeBlock, DoneButton, LessonNo, Quiz } from '@/components/Lesson'
import { abs, seoTitle } from '@/lib/seller'
import { orgRef } from '@/lib/brand'
import '../../../learn.css'

type Data = { lesson: Row; prev: Row | null; next: Row | null; lessons: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ xem?: string }> }

const load = async ({ params, searchParams }: Props) => {
  const [{ slug }, { xem = '' }] = await Promise.all([params, searchParams])
  const qs = xem ? `?xem=${encodeURIComponent(xem)}` : ''
  return { qs, d: await api<Data>(`/api/lessons/${encodeURIComponent(slug)}${qs}`) }
}

export async function generateMetadata(p: Props): Promise<Metadata> {
  const { d } = await load(p)
  if (!d) return {}
  const l = d.lesson
  const description = plainText(l.summary) || undefined
  return {
    title: seoTitle(String(l.title)), description, alternates: { canonical: `/hoc-lap-trinh/${l.slug}` },
    robots: Number(l.visible) ? undefined : { index: false, follow: false },
    openGraph: { type: 'article', locale: 'vi_VN', siteName: 'AI Học Dễ', title: l.title, description, images: [l.cover ? abs(String(l.cover)) : '/og-default.png'] },
  }
}

export default async function Lesson(p: Props) {
  const [{ d, qs }, site] = await Promise.all([load(p), getSite()])
  if (!d) notFound()
  const { lesson: l, prev, next, lessons } = d
  const goals = (l.goals ?? []) as string[]
  const items = (l.items ?? []) as Row[]
  const libs = (l.libs ?? []) as string[]
  const steps = (l.steps ?? []) as { title: string; body: string }[]
  const wiring = rowsOf(l.wiring), trouble = rowsOf(l.trouble)
  const code = String(l.code ?? '').replace(/\r\n/g, '\n').trim()
  const notes = wiring.some((r) => r[2])
  const chatOn = site?.settings.chat_on === '1'
  const jump = [
    l.body && ['kien-thuc', 'Kiến thức'], items.length && ['chuan-bi', 'Chuẩn bị'], wiring.length && ['noi-day', 'Nối dây'],
    steps.length && ['cac-buoc', 'Các bước'], code && ['chuong-trinh', 'Chương trình'], trouble.length && ['sua-loi', 'Sửa lỗi'],
    l.challenge && ['thu-thach', 'Thử thách'], l.quiz?.length && ['on-tap', 'Ôn tập'],
  ].filter(Boolean) as [string, string][]
  const ld = {
    '@context': 'https://schema.org', '@type': 'LearningResource', name: l.title, description: plainText(l.summary), inLanguage: 'vi',
    learningResourceType: 'Lesson', educationalLevel: 'Beginner', isAccessibleForFree: true, timeRequired: `PT${l.minutes}M`, teaches: goals,
    url: abs(`/hoc-lap-trinh/${l.slug}`), dateModified: l.updated_at || undefined, provider: orgRef,
    isPartOf: { '@type': 'Course', name: 'Lập trình ESP32 cho người mới', url: abs('/hoc-lap-trinh') },
  }
  return (
    <main id="main" className="kb-page">
      <EditTarget res="lessons" id={Number(l.id)} />
      {Number(l.visible) ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} /> : null}
      <PreviewBar hidden={!Number(l.visible)} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Học lập trình', href: `/hoc-lap-trinh${qs}` }, { label: `Bài ${l.n}` }]} />
          <div className="page-title">
            <span className="ico"><Icon name={resolveIcon(l.icon) || 'terminal'} /></span>
            <h1>{l.title}</h1>
          </div>
          <RichText className="lead" html={l.summary} />
          <div className="meta kb-meta"><span>Bài {l.n}/{l.total}</span><span>{l.chapter_name}</span><span>Khoảng {l.minutes} phút</span></div>
          {jump.length > 1 && <nav className="toc" aria-label="Mục lục">{jump.map(([id, t]) => <a key={id} href={`#${id}`}>{t}</a>)}</nav>}
        </div>
      </div>

      <section className="tight">
        <div className="wrap kb-layout">
          <div className="kb-main ls-main">
            {goals.length > 0 && (
              <div className="card ls-goals">
                <h2>Học xong bài này, bạn sẽ</h2>
                <ul>{goals.map((g) => <li key={g}><Icon name="check" /> <span>{g}</span></li>)}</ul>
              </div>
            )}
            {l.video && <YouTube id={String(l.video)} title={String(l.title)} className="kb-video" />}
            {l.body && <article id="kien-thuc" className="prose kb-prose ls-anchor" dangerouslySetInnerHTML={{ __html: rich(l.body) }} />}

            {items.length > 0 && <>
              <h2 className="kb-h" id="chuan-bi">Chuẩn bị</h2>
              <BuildItems items={items} shopTotal={Number(l.shop_total)} estTotal={Number(l.est_total)} />
            </>}
            {wiring.length > 0 && <>
              <h2 className="kb-h" id="noi-day">Nối dây</h2>
              <div className="kb-scroll">
                <table className="kb-pins">
                  <thead><tr><th>Linh kiện</th><th>ESP32 DevKit V1</th>{notes && <th>Ghi chú</th>}</tr></thead>
                  <tbody>{wiring.map((r, i) => <tr key={i}><td><b>{r[0]}</b></td><td>{r[1]}</td>{notes && <td>{r[2]}</td>}</tr>)}</tbody>
                </table>
              </div>
              <div className="callout warn">Rút cáp USB trước khi nối dây. Kiểm tra lại 3V3, 5V và GND rồi mới cấp điện.</div>
            </>}
            {steps.length > 0 && <>
              <h2 className="kb-h" id="cac-buoc">Làm từng bước</h2>
              <ol className="kb-steps">
                {steps.map((s, i) => (
                  <li key={i} className="card">
                    <span className="kb-step-n" aria-hidden="true">{i + 1}</span>
                    <div><h3>{s.title}</h3><RichText className="kb-step-body" html={s.body} /></div>
                  </li>
                ))}
              </ol>
            </>}
            {code && <>
              <h2 className="kb-h" id="chuong-trinh">Chương trình</h2>
              {libs.length > 0 && <p className="ls-libs">Cài trước trong <b>Tools → Manage Libraries</b>: {libs.map((x, i) => <span key={x}>{i > 0 && ', '}<code>{x}</code></span>)}. Nếu được hỏi, chọn <b>Install All</b>.</p>}
              <CodeBlock code={code} html={highlightCpp(code)} name={String(l.slug)} />
            </>}
            {l.explain && <>
              <h3 className="ls-h3">Giải thích</h3>
              <div className="prose kb-prose" dangerouslySetInnerHTML={{ __html: rich(l.explain) }} />
            </>}
            {trouble.length > 0 && <>
              <h2 className="kb-h" id="sua-loi">Chưa chạy? Kiểm tra ở đây</h2>
              <dl className="ls-fix">{trouble.map((r, i) => <div key={i}><dt>{r[0]}</dt><dd>{r.slice(1).join(' | ')}</dd></div>)}</dl>
            </>}
            {l.challenge && (
              <div className="card ls-chal ls-anchor" id="thu-thach">
                <h2><Icon name="sparkle" /> Thử thách</h2>
                <div className="prose" dangerouslySetInnerHTML={{ __html: rich(l.challenge) }} />
                {chatOn && <AskAI q={`Cho mình một gợi ý nhỏ (chưa đưa lời giải) cho thử thách của bài "${l.title}".`} label="Xin một gợi ý" />}
              </div>
            )}
            {l.quiz?.length > 0 && <>
              <h2 className="kb-h" id="on-tap">Ôn nhanh</h2>
              <Quiz key={String(l.slug)} items={l.quiz} />
            </>}
            <DoneButton slug={String(l.slug)} next={next ? { slug: String(next.slug), title: String(next.title) } : null} qs={qs} />
            <nav className="ls-pager" aria-label="Chuyển bài">
              {prev && <Link href={`/hoc-lap-trinh/${prev.slug}${qs}`} className="card"><small><Icon name="arrow-left" /> Bài trước</small><b>{prev.title}</b></Link>}
              {next && <Link href={`/hoc-lap-trinh/${next.slug}${qs}`} className="card nx"><small>Bài tiếp theo <Icon name="arrow-right" /></small><b>{next.title}</b></Link>}
            </nav>
          </div>
          <aside className="kb-aside">
            <nav className="card kb-box ls-side" aria-label="Các bài trong khoá">
              <h2>Lộ trình</h2>
              <ol>
                {lessons.map((x, i) => (
                  <li key={x.slug}>
                    <Link href={`/hoc-lap-trinh/${x.slug}${qs}`} className={x.slug === l.slug ? 'on' : ''} aria-current={x.slug === l.slug ? 'page' : undefined}>
                      <LessonNo slug={String(x.slug)} n={i + 1} /><span>{x.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </nav>
            {chatOn && (
              <div className="card kb-box kb-ask">
                <h2>Bị kẹt?</h2>
                <p>Trợ lý AI đọc được mã và sơ đồ của bài này. Hãy mô tả hiện tượng hoặc dán dòng báo lỗi.</p>
                <AskAI q={`Mình đang học bài "${l.title}" và gặp vấn đề: `} label="Hỏi trợ lý AI" className="btn btn-primary btn-block" />
              </div>
            )}
          </aside>
        </div>
      </section>
    </main>
  )
}
