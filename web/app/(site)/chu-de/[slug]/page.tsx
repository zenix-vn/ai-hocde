import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, buildSlugs, type Row } from '@/lib/api'
import { TOPICS } from '@/lib/topics'
import { orgRef } from '@/lib/brand'
import { abs, seoTitle } from '@/lib/seller'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'
import { ArticleCard, BuildCard } from '@/components/Kb'

type Data = { slug: string; name: string; articles: Row[]; builds: Row[]; products: Row[] }
type Props = { params: Promise<{ slug: string }> }

// ISR như trang sản phẩm. Chủ đề chưa đủ 4 bài: API trả 404 → trang 404, tự mở khi đủ bài.
export const generateStaticParams = () => buildSlugs('topics')

const load = async ({ params }: Props) => {
  const { slug } = await params
  const text = Object.hasOwn(TOPICS, slug) ? TOPICS[slug] : null
  const d = text && await api<Data>(`/api/kb/topics/${slug}`)
  return text && d ? { text, d } : null
}

export async function generateMetadata(p: Props): Promise<Metadata> {
  const x = await load(p)
  if (!x) return {}
  return { title: seoTitle(x.text.title), description: x.text.description, alternates: { canonical: `/chu-de/${x.d.slug}` } }
}

export default async function Topic(p: Props) {
  const x = await load(p)
  if (!x) notFound()
  const { text, d } = x
  const levels = [...new Set(d.articles.map((a) => String(a.level_name)))]
  const ld = {
    '@context': 'https://schema.org', '@type': 'CollectionPage', name: text.title, description: text.description, url: abs(`/chu-de/${d.slug}`), inLanguage: 'vi', publisher: orgRef,
    mainEntity: { '@type': 'ItemList', itemListElement: d.articles.map((a, i) => ({ '@type': 'ListItem', position: i + 1, name: a.title, url: abs(`/kien-thuc/${a.slug}`) })) },
  }
  return (
    <main id="main" className="kb-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Kiến thức', href: '/kien-thuc' }, { label: `Chủ đề ${d.name}` }]} />
          <h1>{text.title}</h1>
          <p className="lead">{text.lead}</p>
        </div>
      </div>
      <section className="tight">
        <div className="wrap prose kb-prose">{text.intro.map((t) => <p key={t.slice(0, 30)}>{t}</p>)}</div>
      </section>
      <section className="tight">
        <div className="wrap">
          <div className="sec-head"><h2>Lộ trình từ dễ đến khó</h2></div>
          {levels.map((l, i) => (
            <div key={l} style={{ marginTop: i ? 32 : 0 }}>
              <h3 style={{ marginBottom: 14 }}>Bước {i + 1}: {l}</h3>
              <div className="grid g3">{d.articles.filter((a) => a.level_name === l).map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
            </div>
          ))}
        </div>
      </section>
      {d.builds.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Công thức build nên thử</h2></div>
            <div className="grid g3">{d.builds.map((b) => <BuildCard key={b.slug} b={b} />)}</div>
          </div>
        </section>
      )}
      {d.products.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Mạch và linh kiện liên quan</h2></div>
            <div className="grid g4">{d.products.map((q) => <ProductCard key={q.id} p={q} />)}</div>
          </div>
        </section>
      )}
    </main>
  )
}
