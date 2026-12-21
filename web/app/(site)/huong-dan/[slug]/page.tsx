import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { FlasherScript } from '@/components/Client'
import { cms } from '@/lib/icons'
import { seoTitle } from '@/lib/seller'

const GROUP = 'huong-dan'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${(await params).slug}`)
  return p ? { title: seoTitle(String(p.title)), description: p.description || undefined } : {}
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${(await params).slug}`)
  if (!p) notFound()
  return (
    <main id="main">
      {String(p.body).includes('esp-web-install-button') && <FlasherScript />}
      <div dangerouslySetInnerHTML={{ __html: cms(p.body) }} />
    </main>
  )
}
