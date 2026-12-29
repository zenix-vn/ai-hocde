import type { Metadata, Viewport } from 'next'
import { Be_Vietnam_Pro } from 'next/font/google'
import { getSite } from '@/lib/api'

// Be Vietnam Pro: font do người Việt thiết kế, dấu tiếng Việt cân và rõ. Tự host lúc build (không gọi Google khi chạy).
const vnFont = Be_Vietnam_Pro({ subsets: ['latin', 'vietnamese'], weight: ['400', '500', '600', '700', '800'], display: 'swap', variable: '--font-vn' })

export const viewport: Viewport = {
  themeColor: [{ media: '(prefers-color-scheme: dark)', color: '#0a0e17' }, { media: '(prefers-color-scheme: light)', color: '#f5f7fc' }],
  width: 'device-width', initialScale: 1, viewportFit: 'cover', // cover: thanh dưới đáy điện thoại chừa chỗ vạch Home (safe-area)
}

// Favicon: app/favicon.ico, app/icon.png, app/apple-icon.png (Next tự gắn thẻ <link>).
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
