import '../site.css'
import { getSite } from '@/lib/api'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { CartProvider } from '@/components/Cart'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const site = await getSite()
  const s = site?.settings ?? {}
  const name = s.site_name ?? 'AI Học Dễ'
  const shopOn = s.shop_enabled !== '0'
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Organization', name, url: 'https://ai.hocde.vn', parentOrganization: { '@type': 'Organization', name: 'hocde.vn', url: 'https://hocde.vn' } },
    { '@context': 'https://schema.org', '@type': 'WebSite', name, url: 'https://ai.hocde.vn', inLanguage: 'vi',
      potentialAction: shopOn ? { '@type': 'SearchAction', target: 'https://ai.hocde.vn/cua-hang?q={q}', 'query-input': 'required name=q' } : undefined },
  ]
  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <a className="skip" href="#main">Bỏ qua, tới nội dung chính</a>
      <CartProvider>
        <Header siteName={name} menu={site?.menu ?? []} shopOn={shopOn} />
        {children}
        <Footer siteName={name} footerHtml={s.footer_text ?? ''} shopOn={shopOn} tagline={s.site_tagline} />
      </CartProvider>
    </div>
  )
}
