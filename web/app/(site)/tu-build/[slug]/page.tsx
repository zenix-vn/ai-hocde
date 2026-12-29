import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Reviews from '@/components/Reviews'
import Community from '@/components/Community'
import { sellerOf } from '@/lib/seller'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EditTarget } from '@/components/QuickEdit'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, rich } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { ArticleCard, BuildCard, GOAL_ICON, LEVEL_SHORT, PreviewBar } from '@/components/Kb'
import { AskAI, BuildItems } from '@/components/KbClient'
import { YouTube } from '@/components/Client'
import { seoTitle } from '@/lib/seller'

type Data = { build: Row; articles: Row[]; others: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ xem?: string }> }

const load = async ({ params, searchParams }: Props) => {
  const [{ slug }, { xem = '' }] = await Promise.all([params, searchParams])
  return api<Data>(`/api/builds/${encodeURIComponent(slug)}${xem ? `?xem=${encodeURIComponent(xem)}` : ''}`)
}

export async function generateMetadata(p: Props): Promise<Metadata> {
  const d = await load(p)
  if (!d) return {}
  const b = d.build
  return {
    title: seoTitle(String(b.title), ' — tự làm từng bước'), description: plainText(b.summary) || undefined, alternates: { canonical: `/tu-build/${b.slug}` },
    robots: Number(b.visible) ? undefined : { index: false, follow: false },
  }
}

export default async function Build(p: Props) {
  const [d, site] = await Promise.all([load(p), getSite()])
  if (!d) notFound()
  const { build: b, articles, others } = d
  const chatOn = site?.settings.chat_on === '1'
  const fw = b.firmware as Row | undefined
  const steps = (b.steps ?? []) as { title: string; body: string }[]
  const items = (b.items ?? []) as Row[]
  const ld = Number(b.visible) && steps.length ? {
    '@context': 'https://schema.org', '@type': 'HowTo', name: b.title, description: plainText(b.summary), inLanguage: 'vi',
    totalTime: Number(b.minutes) ? `PT${Number(b.minutes)}M` : undefined,
    supply: items.filter((it) => !it.optional).map((it) => ({ '@type': 'HowToSupply', name: it.name })),
    step: steps.map((s, i) => ({ '@type': 'HowToStep', position: i + 1, name: s.title, text: plainText(s.body) })),
  } : null
  return (
    <main id="main" className="kb-page">
      <EditTarget res="builds" id={Number(b.id)} />
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      <PreviewBar hidden={!Number(b.visible)} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tự build', href: '/tu-build' }, { label: b.title }]} />
          <div className="page-title">
            <span className="ico"><Icon name={resolveIcon(b.icon) || GOAL_ICON[b.goal] || 'cube'} /></span>
            <h1>{b.title}</h1>
          </div>
          <RichText className="lead" html={b.summary} />
          <div className="kb-facts lg">
            <span className={`lv lv-${b.level}`}>{LEVEL_SHORT[b.level] ?? b.level} — {String(b.level_name || '').split('—')[1]?.trim()}</span>
            <span><Icon name={Number(b.solder) ? 'bolt' : 'check'} /> {Number(b.solder) ? 'Cần hàn vài mối' : 'Không cần hàn'}</span>
            <span><Icon name="clock" /> Khoảng {b.minutes} phút</span>
            {b.goal_name && <span><Icon name={GOAL_ICON[b.goal] ?? 'cube'} /> {b.goal_name}</span>}
          </div>
        </div>
      </div>

      <section className="tight">
        <div className="wrap kb-layout">
          <div className="kb-main">
            {b.video && <YouTube id={String(b.video)} title={String(b.title)} className="kb-video" />}
            {b.body && <div className="prose kb-prose kb-intro" dangerouslySetInnerHTML={{ __html: rich(b.body) }} />}

            <h2 className="kb-h" id="linh-kien">Cần chuẩn bị</h2>
            <BuildItems items={items} shopTotal={Number(b.shop_total)} estTotal={Number(b.est_total)} />

            {fw && (
              <div className="card bf-fw">
                <span className="dd-ico"><Icon name="download" /></span>
                <span><b>Firmware: {fw.name} <small className="muted">v{fw.version}</small></b><small>{plainText(fw.summary) || 'Nạp ngay bằng Chrome trên máy tính hoặc điện thoại (Android, iPhone cổng USB-C), không cần cài phần mềm.'}</small></span>
                <span className="bf-fw-go">
                  <Link className="btn btn-primary btn-sm" href={`/mach/${fw.board_slug}?fw=${fw.slug}`}><Icon name="download" /> Nạp firmware</Link>
                  {(b.guide || fw.guide_url) && <Link className="btn btn-ghost btn-sm" href={b.guide || fw.guide_url}><Icon name="book" /> Hướng dẫn</Link>}
                </span>
              </div>
            )}
            {!fw && b.guide && <p><Link className="btn btn-ghost btn-sm" href={b.guide}><Icon name="book" /> Xem hướng dẫn chi tiết</Link></p>}

            {steps.length > 0 && <>
              <h2 className="kb-h" id="cac-buoc">Làm từng bước</h2>
              <ol className="kb-steps">
                {steps.map((s, i) => (
                  <li key={i} className="card">
                    <span className="kb-step-n" aria-hidden="true">{i + 1}</span>
                    <div>
                      <h3>{s.title}</h3>
                      <RichText className="kb-step-body" html={s.body} />
                    </div>
                  </li>
                ))}
              </ol>
            </>}
          </div>
          <aside className="kb-aside">
            <div className="card kb-box">
              <h2>Tóm tắt</h2>
              <ul className="kb-sum">
                <li><span>Độ khó</span><b>{LEVEL_SHORT[b.level] ?? b.level}</b></li>
                <li><span>Hàn mạch</span><b>{Number(b.solder) ? 'Có' : 'Không'}</b></li>
                <li><span>Thời gian</span><b>~{b.minutes} phút</b></li>
                <li><span>Linh kiện</span><b>{items.filter((it) => !it.optional).length} món</b></li>
                {Number(b.est_total) > 0 && <li><span>Chi phí</span><b>~{Number(b.est_total).toLocaleString('vi-VN')} đ</b></li>}
              </ul>
              <div className="kb-jump"><a href="#linh-kien">Linh kiện</a>{steps.length > 0 && <a href="#cac-buoc">Các bước</a>}</div>
            </div>
            {chatOn && (
              <div className="card kb-box kb-ask">
                <h2>Kẹt ở bước nào?</h2>
                <p>Mô tả hiện tượng (đèn không sáng, máy không nhận cổng…), trợ lý AI sẽ chỉ cách kiểm tra.</p>
                <AskAI q={`Mình đang làm "${b.title}" và gặp vấn đề: `} label="Hỏi trợ lý AI" className="btn btn-primary btn-block" />
              </div>
            )}
            {articles.length > 0 && (
              <div className="card kb-box">
                <h2>Nên đọc trước</h2>
                {articles.map((a) => (
                  <Link key={a.slug} href={`/kien-thuc/${a.slug}`} className="mini">
                    <span className="dd-ico"><Icon name="book" /></span>
                    <span><b>{a.title}</b><small>{a.level_name} · {a.minutes} phút đọc</small></span>
                  </Link>
                ))}
              </div>
            )}
            <Community x={sellerOf(site?.settings)} variant="box" topic="bản build của bạn" />
          </aside>
        </div>
      </section>

      {others.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-row">
              <div className="sec-head"><h2>Công thức khác</h2></div>
              <Link href="/tu-build" className="btn btn-ghost btn-sm">Tất cả công thức <Icon name="arrow-right" /></Link>
            </div>
            <div className="grid g3">{others.map((o) => <BuildCard key={o.slug} b={o} />)}</div>
          </div>
        </section>
      )}
      {Number(b.id) > 0 && Number(b.visible) === 1 && (
        <section className="tight">
          <div className="wrap rv-narrow"><Reviews type="build" id={Number(b.id)} title="Bình luận & kinh nghiệm build" /></div>
        </section>
      )}
      {articles.length > 3 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Kiến thức liên quan</h2></div>
            <div className="grid g4">{articles.map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
          </div>
        </section>
      )}
    </main>
  )
}
