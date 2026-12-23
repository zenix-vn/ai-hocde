import '../site.css'
import '../commerce.css'
import '../chat.css'
import '../kb.css'
import '../promo.css'
import '../mobile.css'
import '../reviews.css'
import '../community.css'
import { api, getSite, type Row } from '@/lib/api'
import Header from '@/components/Header'
import Footer from '@/components/Footer'
import { CartProvider } from '@/components/Cart'
import { SellerProvider } from '@/components/SellerContext'
import { GiftBox, PromoPopup } from '@/components/Promo'
import ChatBubble from '@/components/ChatBubble'
import { CartToast, MobileTabBar } from '@/components/Mobile'
import Script from 'next/script'
import { Suspense } from 'react'
import EvTracker from '@/components/EvTracker'
import YtLite from '@/components/YtLite'
import { sellerOf, orgContact } from '@/lib/seller'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, cats] = await Promise.all([getSite(), api<{ categories: Row[] }>('/api/shop/categories').catch(() => null)])
  const categories = (cats?.categories ?? []).map((c) => ({ slug: String(c.slug), name: String(c.name), icon: String(c.icon ?? ''), n: Number(c.n ?? 0) }))
  const s = site?.settings ?? {}
  const name = s.site_name ?? 'AI Học Dễ'
  const shopOn = s.shop_enabled !== '0'
  const chatOn = s.chat_on === '1'
  const seller = sellerOf(s)
  const gaId = /^G-[A-Z0-9]{4,20}$/.test(s.ga_id ?? '') ? s.ga_id : ''
  const ld = [
    { '@context': 'https://schema.org', '@type': 'Organization', name, url: 'https://ai.hocde.vn', ...orgContact(seller), parentOrganization: { '@type': 'Organization', name: 'hocde.vn', url: 'https://hocde.vn' } },
    { '@context': 'https://schema.org', '@type': 'WebSite', name, url: 'https://ai.hocde.vn', inLanguage: 'vi',
      potentialAction: shopOn ? { '@type': 'SearchAction', target: 'https://ai.hocde.vn/tim-kiem?q={q}', 'query-input': 'required name=q' } : undefined },
  ]
  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      {gaId && <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');`}</Script>
      </>}
      <Suspense fallback={null}><EvTracker /></Suspense>
      <YtLite />
      <a className="skip" href="#main">Bỏ qua, tới nội dung chính</a>
      <SellerProvider value={seller}><CartProvider>
        <Header siteName={name} menu={site?.menu ?? []} shopOn={shopOn} categories={categories} />
        {children}
        <Footer siteName={name} footerHtml={s.footer_text ?? ''} shopOn={shopOn} tagline={s.site_tagline} categories={categories} seller={seller} />
        {shopOn && site?.promo?.gift && <GiftBox conf={site.promo.gift} />}
        {site?.promo?.popup && <PromoPopup p={site.promo.popup} />}
        <MobileTabBar shopOn={shopOn} />
        {shopOn && <CartToast />}
        {chatOn && <ChatBubble name={s.chat_name || 'Trợ lý AI'} greeting={s.chat_greeting ?? ''}
          suggest={(s.chat_suggest ?? '').split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 5)}
          humanUrl={/^https:\/\//.test(s.chat_human_url ?? '') ? s.chat_human_url : ''} humanLabel={s.chat_human_label || 'Chat với nhân viên'} teaser={s.chat_teaser ?? ''} />}
      </CartProvider></SellerProvider>
    </div>
  )
}
