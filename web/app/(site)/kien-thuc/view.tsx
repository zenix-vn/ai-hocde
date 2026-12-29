import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { ArticleCard, CAT_ICON, KbNav } from '@/components/Kb'
import { seoTitle } from '@/lib/seller'

type Meta = { categories: Row[]; levels: Row[]; n_articles: number; n_parts: number; n_builds: number; n_lessons: number; kb_title: string; kb_lead: string }
type SP = Promise<{ cat?: string; level?: string; q?: string }>

export async function generateMetadata(): Promise<Metadata> {
  const m = await api<Meta>('/api/kb/meta')
  return {
    title: seoTitle(m?.kb_title || 'Kiến thức ESP32, linh kiện cho người mới'),
    description: plainText(m?.kb_lead) || 'Bài viết dễ hiểu về mạch ESP32, màn hình, cảm biến, âm thanh, nguồn điện và kỹ năng hàn mạch — có sơ đồ nối dây và ví dụ thực tế.',
    alternates: { canonical: '/kien-thuc' },
  }
}

export default async function Knowledge({ searchParams }: { searchParams: SP }) {
  const { cat = '', level = '', q = '' } = await searchParams
  const qs = new URLSearchParams({ ...(cat && { cat }), ...(level && { level }), ...(q && { q }) })
  const [m, d, tp] = await Promise.all([api<Meta>('/api/kb/meta'), api<{ articles: Row[] }>(`/api/kb/articles?${qs}`), api<{ topics: Row[] }>('/api/kb/topics')])
  const topics = tp?.topics ?? []
  const list = d?.articles ?? []
  const cats = (m?.categories ?? []).filter((c) => Number(c.n) > 0)
  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(cat && { cat }), ...(level && { level }), ...(q && { q }), ...over })
    for (const [k, v] of [...p]) if (!v) p.delete(k)
    const t = p.toString()
    return `/kien-thuc${t ? `?${t}` : ''}`
  }
  const filtered = !!(cat || level || q)
  return (
    <main id="main">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Kiến thức' }]} />
          <KbNav on="kien-thuc" lessons={Number(m?.n_lessons ?? 0)} />
          <h1>{m?.kb_title || <>Kiến thức <span>ESP32</span> cho người mới</>}</h1>
          <RichText className="lead" html={m?.kb_lead || 'Mạch ESP32, màn hình, cảm biến, âm thanh, nguồn điện và kỹ năng hàn — giải thích dễ hiểu, có sơ đồ nối dây và ví dụ thực tế.'} />
          {cats.length > 1 && (
            <div className="toc">
              <Link prefetch={false} href={href({ cat: '' })} className={!cat ? 'on' : ''}><Icon name="layers" /> Tất cả ({m?.n_articles ?? 0})</Link>
              {cats.map((c) => (
                <Link key={c.value} prefetch={false} href={href({ cat: c.value })} className={cat === c.value ? 'on' : ''}><Icon name={CAT_ICON[c.value] ?? 'book'} /> {c.label} ({c.n})</Link>
              ))}
            </div>
          )}
          {topics.length > 0 && (
            <div className="toc" role="group" aria-label="Chủ đề">
              {topics.map((t) => <Link key={t.slug} href={`/chu-de/${t.slug}`}><Icon name="sparkle" /> Chủ đề {t.name} ({t.n})</Link>)}
            </div>
          )}
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          <form className="shop-bar" action="/kien-thuc" method="get" role="search">
            {cat && <input type="hidden" name="cat" value={cat} />}
            <div className="field-search">
              <Icon name="search" />
              <input type="search" name="q" defaultValue={q} placeholder="Tìm bài: I2S, cảm biến nhiệt độ, pin…" aria-label="Tìm bài kiến thức" />
            </div>
            <select name="level" defaultValue={level} aria-label="Độ khó">
              <option value="">Mọi độ khó</option>
              {(m?.levels ?? []).map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
            </select>
            <button className="btn btn-ghost">Tìm</button>
          </form>
          {list.length ? (
            <div className="grid g3">{list.map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
          ) : (
            <div className="card empty">
              {filtered ? <>Không có bài phù hợp. <Link href="/kien-thuc">Xem tất cả bài</Link></> : 'Các bài kiến thức đang được biên soạn — quay lại sớm nhé.'}
            </div>
          )}
        </div>
      </section>
      {(Number(m?.n_builds) > 0 || Number(m?.n_parts) > 0) && (
        <section className="tight">
          <div className="wrap grid kb-cta">
            {Number(m?.n_builds) > 0 && (
              <Link href="/tu-build" className="card kb-cta-card">
                <span className="ico"><Icon name="cube" /></span>
                <h3>Mới bắt đầu? Thử Tự build</h3>
                <p>Trả lời 3 câu hỏi, nhận công thức làm sản phẩm đầu tiên: đủ linh kiện, sơ đồ nối, từng bước.</p>
              </Link>
            )}
            {Number(m?.n_parts) > 0 && (
              <Link href="/linh-kien" className="card kb-cta-card">
                <span className="ico"><Icon name="chip" /></span>
                <h3>Thư viện linh kiện</h3>
                <p>{m?.n_parts} linh kiện phổ biến: thông số, sơ đồ chân nối với ESP32, giá tham khảo và lưu ý cho người mới.</p>
              </Link>
            )}
          </div>
        </section>
      )}
    </main>
  )
}
