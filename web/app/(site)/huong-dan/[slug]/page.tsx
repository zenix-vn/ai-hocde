import { notFound } from 'next/navigation'
import { EditTarget } from '@/components/QuickEdit'
import type { Metadata } from 'next'
import { api, buildSlugs, type Row } from '@/lib/api'
import { FlasherScript } from '@/components/Flasher'
import { AfterFw, GroupStrip } from '@/components/Nudge'
import { cms } from '@/lib/icons'
import { seoTitle } from '@/lib/seller'

const GROUP = 'huong-dan'

// ISR: dựng trang ở lượt xem đầu rồi giữ trong cache (làm mới nền mỗi 60 giây, admin lưu là xoá ngay — lib/api.ts).
export const generateStaticParams = () => buildSlugs('pages', GROUP)

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${(await params).slug}`)
  return p ? { title: seoTitle(String(p.title)), description: p.description || undefined } : {}
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const p = await api<Row>(`/api/pages?slug=${GROUP}/${(await params).slug}`)
  if (!p) notFound()
  return (
    <main id="main">
      <EditTarget res="pages" id={Number(p.id)} />
      {String(p.body).includes('esp-web-install-button') && <FlasherScript />}
      <div className="cms" dangerouslySetInnerHTML={{ __html: cms(p.body) }} />
      <div className="wrap"><AfterFw /><GroupStrip place="guide" /></div>
    </main>
  )
}
