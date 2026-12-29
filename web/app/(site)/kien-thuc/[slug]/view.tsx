import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EditTarget } from '@/components/QuickEdit'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, rich } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'
import { ArticleCard, BuildCard, CAT_ICON, PreviewBar, priceHint } from '@/components/Kb'
import { AskAI } from '@/components/KbClient'
import { YouTube } from '@/components/Client'
import { abs, seoTitle } from '@/lib/seller'
import { ogUrl } from '@/lib/og-url'
import Reviews from '@/components/Reviews'
import Community from '@/components/Community'
import { sellerOf } from '@/lib/seller'
import { ABOUT_URL, authorOf, orgRef, viDate } from '@/lib/brand'

type Data = { article: Row; parts: Row[]; products: Row[]; related: Row[]; builds: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ xem?: string }> }

const load = async ({ params, searchParams }: Props) => {
  const [{ slug }, { xem = '' }] = await Promise.all([params, searchParams])
  return api<Data>(`/api/kb/articles/${encodeURIComponent(slug)}${xem ? `?xem=${encodeURIComponent(xem)}` : ''}`)
}

export async function generateMetadata(p: Props): Promise<Metadata> {
  const d = await load(p)
  if (!d) return {}
  const a = d.article
  const og = a.cover ? { url: abs(String(a.cover)), alt: String(a.title) } : { url: abs(ogUrl(String(a.slug))), width: 1200, height: 630, alt: String(a.title) }
  return {
    title: seoTitle(String(a.title)), description: plainText(a.summary) || undefined, alternates: { canonical: `/kien-thuc/${a.slug}` },
    robots: Number(a.visible) ? undefined : { index: false, follow: false },
    // Không có ảnh bìa → ảnh tự vẽ có tiêu đề bài (app/og/kien-thuc/[slug]) thay ảnh mặc định của site.
    openGraph: { type: 'article', locale: 'vi_VN', siteName: 'AI Học Dễ', title: a.title, description: plainText(a.summary) || undefined, images: [og] },
    twitter: { card: 'summary_large_image', title: a.title, description: plainText(a.summary) || undefined, images: [og.url] },
  }
}

export default async function Article(p: Props) {
  const [d, site] = await Promise.all([load(p), getSite()])
  if (!d) notFound()
  const { article: a, parts, products, related, builds } = d
  const chatOn = site?.settings.chat_on === '1'
  const toc = (a.toc ?? []) as { id: string; text: string }[]
  const posted = viDate(a.published_at), updated = viDate(a.updated_at)
  const author = authorOf(site?.settings)
  const sources = (a.sources ?? []) as { title: string; url: string }[]
  const ld = {
    '@context': 'https://schema.org', '@type': 'TechArticle', headline: a.title, description: plainText(a.summary), inLanguage: 'vi',
    dateModified: a.updated_at || undefined, datePublished: a.published_at || undefined, url: abs(`/kien-thuc/${a.slug}`),
    mainEntityOfPage: { '@type': 'WebPage', '@id': abs(`/kien-thuc/${a.slug}`) }, author: author.ld,
    image: abs(String(a.cover || ogUrl(String(a.slug)))),
    publisher: orgRef, citation: sources.length ? sources.map((x) => ({ '@type': 'CreativeWork', name: x.title, url: x.url })) : undefined,
  }
  return (
    <main id="main" className="kb-page">
      <EditTarget res="articles" id={Number(a.id)} />
      {Number(a.visible) ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} /> : null}
      <PreviewBar hidden={!Number(a.visible)} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Kiến thức', href: '/kien-thuc' }, { label: a.category_name || 'Bài viết', href: a.category ? `/kien-thuc?cat=${a.category}` : undefined }, { label: a.title }]} />
          <div className="page-title">
            <span className="ico"><Icon name={resolveIcon(a.icon) || CAT_ICON[a.category] || 'book'} /></span>
            <h1>{a.title}</h1>
          </div>
          <RichText className="lead" html={a.summary} />
          <div className="meta kb-meta">
            <span>{a.level_name}</span><span>{a.minutes} phút đọc</span>{posted && <span>Đăng <time dateTime={a.published_at}>{posted}</time></span>}{updated && <span>Cập nhật <time dateTime={a.updated_at}>{updated}</time></span>}
            <span>Chịu trách nhiệm: <Link href={ABOUT_URL} rel="author">{author.name}</Link></span>
          </div>
          {toc.length > 1 && <nav className="toc" aria-label="Mục lục">{toc.map((t) => <a key={t.id} href={`#${t.id}`}>{t.text}</a>)}</nav>}
        </div>
      </div>

      <section className="tight">
        <div className="wrap kb-layout">
          <div className="kb-main">
            {a.video && <YouTube id={String(a.video)} title={String(a.title)} className="kb-video" />}
            <article className="prose kb-prose">
              <div dangerouslySetInnerHTML={{ __html: rich(a.body) }} />
              {sources.length > 0 && <>
                <h2 id="nguon-tham-khao">Nguồn tham khảo</h2>
                <ul>{sources.map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noopener">{x.title}</a></li>)}</ul>
              </>}
            </article>
          </div>
          <aside className="kb-aside">
            {parts.length > 0 && (
              <div className="card kb-box">
                <h2>Linh kiện trong bài</h2>
                {parts.map((x) => (
                  <Link key={x.slug} href={`/linh-kien/${x.slug}`} className="mini">
                    <span className="dd-ico"><Icon name={resolveIcon(x.icon) || 'chip'} /></span>
                    <span><b>{x.name}</b><small>{x.kind_name}{priceHint(x) ? ` · ${priceHint(x)}` : ''}</small></span>
                  </Link>
                ))}
              </div>
            )}
            {chatOn && (
              <div className="card kb-box kb-ask">
                <h2>Còn thắc mắc?</h2>
                <p>Trợ lý AI đã đọc bài này — hỏi tiếp bằng tiếng Việt, kể cả câu rất cơ bản.</p>
                <AskAI q={`Về bài "${a.title}": `} label="Hỏi trợ lý AI về bài này" className="btn btn-primary btn-block" />
              </div>
            )}
            <Community x={sellerOf(site?.settings)} variant="box" />
            <div className="card kb-box">
              <h2>Mới bắt đầu?</h2>
              <p>Chọn mục tiêu, nhận công thức làm sản phẩm đầu tiên — đủ linh kiện và từng bước.</p>
              <Link href="/tu-build" className="btn btn-ghost btn-block"><Icon name="cube" /> Tự build sản phẩm</Link>
            </div>
          </aside>
        </div>
      </section>

      {Number(a.id) > 0 && Number(a.visible) === 1 && (
        <section className="tight">
          <div className="wrap rv-narrow"><Reviews type="article" id={Number(a.id)} title="Bình luận & hỏi đáp" /></div>
        </section>
      )}

      {products.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Sản phẩm liên quan tại shop</h2></div>
            <div className="grid g4">{products.map((x) => <ProductCard key={x.id} p={x} />)}</div>
          </div>
        </section>
      )}
      {builds.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Thực hành với công thức build</h2></div>
            <div className="grid g3">{builds.map((b) => <BuildCard key={b.slug} b={b} />)}</div>
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Đọc tiếp</h2></div>
            <div className="grid g4">{related.map((r) => <ArticleCard key={r.slug} a={r} />)}</div>
          </div>
        </section>
      )}
    </main>
  )
}
