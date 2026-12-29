import '../site.css'
import '../commerce.css'
import '../chat.css'
import '../kb.css'
import '../promo.css'
import '../mobile.css'
import '../reviews.css'
import '../community.css'
import '../nudge.css'
import '../foryou.css'
import '../quickedit.css'
import '../lightbox.css'
import '../tour.css'
import '../navprogress.css'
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
import NavProgress from '@/components/NavProgress'
import EvTracker from '@/components/EvTracker'
import CtvCapture from '@/components/CtvCapture'
import YtLite from '@/components/YtLite'
import Lightbox from '@/components/Lightbox'
import Tour from '@/components/Tour'
import { QuickEditHost } from '@/components/QuickEdit'
import { InAppLogin, NudgeCard } from '@/components/Nudge'
import { sellerOf } from '@/lib/seller'
import { siteDesc, siteLd } from '@/lib/brand'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [site, cats, kb] = await Promise.all([
    getSite(), api<{ categories: Row[] }>('/api/shop/categories').catch(() => null),
    api<Record<string, unknown>>('/api/kb/meta').catch(() => null),
  ])
  const categories = (cats?.categories ?? []).map((c) => ({ slug: String(c.slug), name: String(c.name), icon: String(c.icon ?? ''), n: Number(c.n ?? 0) }))
  const s = site?.settings ?? {}
  const name = s.site_name ?? 'AI Học Dễ'
  const shopOn = s.shop_enabled !== '0'
  const chatOn = s.chat_on === '1'
  const seller = sellerOf(s)
  const gaId = /^G-[A-Z0-9]{4,20}$/.test(s.ga_id ?? '') ? s.ga_id : ''
  const ld = siteLd(s, seller, shopOn)
  return (
    <div className="site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      {gaId && <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
        <Script id="ga4" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config','${gaId}');`}</Script>
      </>}
      <Suspense fallback={null}><NavProgress /><EvTracker /><CtvCapture /></Suspense>
      <YtLite />
      <a className="skip" href="#main">Bỏ qua, tới nội dung chính</a>
      <SellerProvider value={seller}><CartProvider>
        <Header siteName={name} menu={site?.menu ?? []} shopOn={shopOn} categories={categories} />
        {children}
        <NudgeCard />
        <InAppLogin />
        <QuickEditHost />
        <Tour auto={s.tour_on !== '0'} have={{
          shop: shopOn, chat: chatOn, lessons: Number(kb?.n_lessons) > 0, articles: Number(kb?.n_articles) > 0,
          parts: Number(kb?.n_parts) > 0, builds: Number(kb?.n_builds) > 0, community: seller?.community ?? '',
        }} />
        <Lightbox />
        <Footer siteName={name} footerHtml={s.footer_text ?? ''} shopOn={shopOn} desc={siteDesc(s)} categories={categories} seller={seller} ctvOn={s.ctv_on === '1'} />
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
