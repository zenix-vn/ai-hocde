import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import { affPrice } from '@/lib/text'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { EditTarget } from '@/components/QuickEdit'
import type { Metadata } from 'next'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, rich } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'
import { ArticleCard, BuildCard, KIND_ICON, PartCard, PreviewBar, priceHint, rowsOf } from '@/components/Kb'
import { AskAI } from '@/components/KbClient'
import { seoTitle } from '@/lib/seller'

type Data = { part: Row; products: Row[]; articles: Row[]; builds: Row[]; similar: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ xem?: string }> }

const load = async ({ params, searchParams }: Props) => {
  const [{ slug }, { xem = '' }] = await Promise.all([params, searchParams])
  return api<Data>(`/api/kb/parts/${encodeURIComponent(slug)}${xem ? `?xem=${encodeURIComponent(xem)}` : ''}`)
}

export async function generateMetadata(p: Props): Promise<Metadata> {
  const d = await load(p)
  if (!d) return {}
  const x = d.part
  return {
    title: seoTitle(String(x.name), ': thông số, sơ đồ chân'), description: plainText(x.summary) || undefined, alternates: { canonical: `/linh-kien/${x.slug}` },
    robots: Number(x.visible) ? undefined : { index: false, follow: false },
  }
}

export default async function Part(p: Props) {
  const [d, site] = await Promise.all([load(p), getSite()])
  if (!d) notFound()
  const { part: x, products, articles, builds, similar } = d
  const chatOn = site?.settings.chat_on === '1'
  const specs = rowsOf(x.specs)
  const pins = rowsOf(x.pinout)
  const hint = priceHint(x)
  return (
    <main id="main" className="kb-page">
      <EditTarget res="parts" id={Number(x.id)} />
      <PreviewBar hidden={!Number(x.visible)} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Linh kiện', href: '/linh-kien' }, { label: x.kind_name || 'Linh kiện', href: `/linh-kien?kind=${x.kind}` }, { label: x.name }]} />
          <div className="page-title">
            <span className="ico"><Icon name={resolveIcon(x.icon) || KIND_ICON[x.kind] || 'chip'} /></span>
            <h1>{x.name}</h1>
          </div>
          <RichText className="lead" html={x.summary} />
          <div className="meta kb-meta">
            <span>{x.kind_name}</span>
            {hint && <span>Giá tham khảo {hint}</span>}
            {products.length > 0 && <span>Có bán tại AI Học Dễ</span>}
          </div>
        </div>
      </div>

      <section className="tight">
        <div className="wrap kb-layout">
          <div className="kb-main">
            {x.image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="kb-part-img" src={x.image} alt={x.name} />
            )}
            {specs.length > 0 && <>
              <h2 className="kb-h">Thông số chính</h2>
              <table className="kb-spec"><tbody>{specs.map((r, i) => <tr key={i}><th>{r[0]}</th><td>{r.slice(1).join(' | ')}</td></tr>)}</tbody></table>
            </>}
            {pins.length > 0 && <>
              <h2 className="kb-h">Nối với ESP32</h2>
              <div className="kb-scroll">
                <table className="kb-pins">
                  <thead><tr><th>Chân linh kiện</th><th>Nối với</th>{pins.some((r) => r[2]) && <th>Ghi chú</th>}</tr></thead>
                  <tbody>{pins.map((r, i) => <tr key={i}><td><code>{r[0]}</code></td><td>{r[1]}</td>{pins.some((y) => y[2]) && <td>{r[2]}</td>}</tr>)}</tbody>
                </table>
              </div>
            </>}
            {x.body && <div className="prose kb-prose" dangerouslySetInnerHTML={{ __html: rich(x.body) }} />}
          </div>
          <aside className="kb-aside">
            {products.length > 0 && (
              <div className="card kb-box">
                <h2>Mua tại shop</h2>
                {products.map((y) => (
                  <Link key={y.id} href={`/san-pham/${y.slug}`} className="mini">
                    <span className="dd-ico"><Icon name={resolveIcon(y.icon) || 'box'} /></span>
                    <span><b>{y.name}</b><small>{Number(y.affiliate) ? affPrice(Number(y.price)) : Number(y.price) > 0 ? `${Number(y.price).toLocaleString('vi-VN')} đ` : 'Miễn phí'}{Number(y.in_stock) ? '' : ' · tạm hết'}</small></span>
                  </Link>
                ))}
              </div>
            )}
            {chatOn && (
              <div className="card kb-box kb-ask">
                <h2>Hỏi về linh kiện này</h2>
                <p>Không chắc nối thế nào, dùng chung được với gì? Hỏi trợ lý AI.</p>
                <AskAI q={`Về linh kiện ${x.name}: `} label="Hỏi trợ lý AI" className="btn btn-primary btn-block" />
              </div>
            )}
            {articles.length > 0 && (
              <div className="card kb-box">
                <h2>Bài viết nhắc tới</h2>
                {articles.map((a) => (
                  <Link key={a.slug} href={`/kien-thuc/${a.slug}`} className="mini">
                    <span className="dd-ico"><Icon name="book" /></span>
                    <span><b>{a.title}</b><small>{a.minutes} phút đọc</small></span>
                  </Link>
                ))}
              </div>
            )}
          </aside>
        </div>
      </section>

      {products.length > 1 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Sản phẩm tại shop</h2></div>
            <div className="grid g4">{products.map((y) => <ProductCard key={y.id} p={y} />)}</div>
          </div>
        </section>
      )}
      {builds.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Công thức build dùng linh kiện này</h2></div>
            <div className="grid g3">{builds.map((b) => <BuildCard key={b.slug} b={b} />)}</div>
          </div>
        </section>
      )}
      {similar.length > 0 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Cùng loại</h2></div>
            <div className="grid g4">{similar.map((s) => <PartCard key={s.slug} p={{ ...s, kind_name: x.kind_name }} />)}</div>
          </div>
        </section>
      )}
      {articles.length > 2 && (
        <section className="tight">
          <div className="wrap">
            <div className="sec-head"><h2>Đọc thêm</h2></div>
            <div className="grid g3">{articles.map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
          </div>
        </section>
      )}
    </main>
  )
}
