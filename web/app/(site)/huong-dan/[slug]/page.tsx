import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { FlasherScript } from '@/components/Client'
import { cms } from '@/lib/icons'
import { breadcrumbLd, JsonLd, SITE_URL } from '@/components/JsonLd'

const GROUP = 'huong-dan'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${(await params).slug}`)
  return p ? { title: p.title, description: p.description || undefined } : {}
}

/** "2026-12-10 08:00:00" → ISO; bỏ qua nếu thiếu hoặc sai. */
const iso = (v: unknown) => {
  const t = v ? Date.parse(String(v).replace(' ', 'T')) : NaN
  return isNaN(t) ? undefined : new Date(t).toISOString()
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${slug}`)
  if (!p) notFound()
  const org = { '@type': 'Organization', name: 'AI Học Dễ', url: SITE_URL }
  const article = {
    '@context': 'https://schema.org', '@type': 'Article', headline: p.title, description: p.description || undefined,
    image: `${SITE_URL}/og-default.png`, inLanguage: 'vi', mainEntityOfPage: `${SITE_URL}/${GROUP}/${slug}`,
    datePublished: iso(p.created_at), dateModified: iso(p.updated_at), author: org, publisher: org,
  }
  return (
    <main id="main">
      <JsonLd data={[article, breadcrumbLd([{ label: 'Trang chủ', href: '/' }, { label: String(p.title) }])]} />
      {String(p.body).includes('esp-web-install-button') && <FlasherScript />}
      <div dangerouslySetInnerHTML={{ __html: cms(p.body) }} />
    </main>
  )
}
