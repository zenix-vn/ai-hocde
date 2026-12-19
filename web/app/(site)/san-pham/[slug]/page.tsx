import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { lines } from '@/lib/text'
import { rich } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard, { Price, ProductImage } from '@/components/ProductCard'
import { AddToCart } from '@/components/Cart'

const OG_DEFAULT = '/og-default.png'
type Data = { product: Row; related: Row[] }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const d = await api<Data>(`/api/shop/products/${(await params).slug}`)
  if (!d) return {}
  const p = d.product
  return { title: p.name, description: p.summary || undefined, openGraph: { type: 'website', locale: 'vi_VN', siteName: 'AI Học Dễ', title: p.name, description: p.summary || undefined, images: [p.image || OG_DEFAULT] }, alternates: { canonical: `/san-pham/${p.slug}` } }
}

export default async function Product({ params }: { params: Promise<{ slug: string }> }) {
  const d = await api<Data>(`/api/shop/products/${(await params).slug}`)
  if (!d) notFound()
  const { product: p, related } = d
  const specs = lines(p.specs, 2)
  const gallery = String(p.gallery || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku || undefined, description: p.summary || undefined,
    image: p.image ? [p.image] : undefined,
    offers: { '@type': 'Offer', priceCurrency: 'VND', price: p.price, availability: p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' },
  }
  return (
    <main id="main">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[
            { label: 'Trang chủ', href: '/' }, { label: 'Cửa hàng', href: '/cua-hang' },
            ...(p.category_slug ? [{ label: p.category_name, href: `/cua-hang?c=${p.category_slug}` }] : []),
            { label: p.name },
          ]} />
        </div>
      </div>
      <section className="tight">
        <div className="wrap pdp">
          <div>
            <ProductImage p={p} size="lg" />
            {gallery.length > 0 && (
              <div className="thumbs">{gallery.map((g, i) => (
                // eslint-disable-next-line @next/next/no-img-element
                <a key={g} href={g} target="_blank" rel="noopener"><img src={g} alt={`${p.name} — ảnh ${i + 1}`} loading="lazy" /></a>
              ))}</div>
            )}
          </div>
          <div>
            <h1 className="pdp-h">{p.name}</h1>
            {p.sku && <div className="muted">Mã: {p.sku}</div>}
            <Price p={p} />
            {p.firmware_id > 0
              ? <p className="stock ok">{p.price > 0 ? 'Sản phẩm số — tải về sau khi thanh toán được xác nhận' : 'Miễn phí — tải về ngay sau khi nhận'}</p>
              : <p className={p.in_stock ? 'stock ok' : 'stock out'}>
                {p.in_stock ? <><Icon name="check-circle" /> {p.track_stock && p.stock <= 5 ? `Chỉ còn ${p.stock} sản phẩm` : 'Còn hàng'}</> : 'Hết hàng'}
              </p>}
            {p.summary && <p className="lead" style={{ fontSize: '1rem' }}>{p.summary}</p>}
            <AddToCart id={p.id} disabled={!p.in_stock} big={!(p.firmware_id > 0)} digital={p.firmware_id > 0} free={p.price <= 0} />
            {p.board_slug && (
              <div className="callout"><b>Firmware:</b> có sẵn firmware & hướng dẫn nạp cho <Link href={`/mach/${p.board_slug}`}>{p.board_name}</Link>.</div>
            )}
            {specs.length > 0 && <table><tbody>{specs.map(([k, v], i) => <tr key={i}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>}
          </div>
        </div>
        {p.body && <div className="wrap"><div className="prose" style={{ marginTop: 34 }} dangerouslySetInnerHTML={{ __html: rich(p.body) }} /></div>}
        {related.length > 0 && (
          <div className="wrap" style={{ marginTop: 48 }}>
            <div className="sec-head"><h2>Sản phẩm liên quan</h2></div>
            <div className="grid g4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div>
          </div>
        )}
      </section>
    </main>
  )
}
