import type { Metadata, Viewport } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import { getSite } from '@/lib/api'

// Be Vietnam Pro: font do người Việt thiết kế, dấu tiếng Việt cân và rõ. Tự host lúc build (không gọi Google khi chạy).
const vnFont = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-vn' })

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#0a0e17' }, { media: '(prefers-color-scheme: light)', color: '#f5f7fc' }],
  width: 'device-width', initialScale: 1, viewportFit: 'cover', // cover: thanh dưới đáy điện thoại chừa chỗ vạch Home (safe-area)
}

const FAVICON = "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'><defs><linearGradient id='g' x1='4' y1='4' x2='36' y2='36' gradientUnits='userSpaceOnUse'><stop stop-color='%2322d3ee'/><stop offset='1' stop-color='%238b7cf6'/></linearGradient></defs><rect x='6' y='11' width='28' height='23' rx='8' fill='url(%23g)'/><path d='M20 11V6.5' stroke='url(%23g)' stroke-width='2.6' stroke-linecap='round'/><circle cx='20' cy='5' r='2.6' fill='url(%23g)'/><rect x='11.5' y='17' width='17' height='11' rx='4.5' fill='%230a0e17'/><circle cx='16.5' cy='22.5' r='2' fill='%2322d3ee'/><circle cx='23.5' cy='22.5' r='2' fill='%2322d3ee'/></svg>"

export async function generateMetadata(): Promise<Metadata> {
  const s = (await getSite())?.settings ?? {}
  return {
    metadataBase: new URL('https://ai.hocde.vn'),
    title: { default: `${s.site_name ?? 'AI Học Dễ'} — ${s.site_tagline ?? ''}`, template: `%s — ${s.site_name ?? 'AI Học Dễ'}` },
    description: s.meta_description,
    alternates: { canonical: './' },
    openGraph: { type: 'website', locale: 'vi_VN', siteName: s.site_name, description: s.meta_description, url: './', images: [{ url: '/og-default.png', width: 1200, height: 630, alt: s.site_name ?? 'AI Học Dễ' }] },
    twitter: { card: 'summary_large_image', images: ['/og-default.png'] },
    robots: { index: true, follow: true, googleBot: { 'max-image-preview': 'large', 'max-snippet': -1 } },
    icons: { icon: FAVICON },
  }
}

// Đặt giao diện sáng/tối trước khi vẽ để không bị nháy: lựa chọn đã lưu, nếu chưa có thì theo hệ điều hành (mặc định tối).
const THEME_SCRIPT = `try{var t=localStorage.getItem('aihd-theme');if(t!=='light'&&t!=='dark')t=matchMedia('(prefers-color-scheme: light)').matches?'light':'dark';document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme='dark'}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" className={vnFont.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body>{children}</body>
    </html>
  )
}
