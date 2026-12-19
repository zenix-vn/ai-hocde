import type { MetadataRoute } from 'next'
import { api, getSite, type Row } from '@/lib/api'

const BASE = 'https://ai.hocde.vn'
export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, d] = await Promise.all([
    getSite(),
    api<{ boards: Row[]; pages: Row[]; products: Row[] }>('/api/sitemap'),
  ])
  const shopOn = site?.settings.shop_enabled !== '0'
  const out: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/firmware`, changeFrequency: 'weekly', priority: 0.9 },
  ]
  for (const b of d?.boards ?? []) out.push({ url: `${BASE}/mach/${b.slug}`, changeFrequency: 'weekly', priority: 0.8 })
  for (const p of d?.pages ?? []) {
    const t = Date.parse(String(p.updated_at).replace(' ', 'T'))
    out.push({ url: `${BASE}/${p.slug}`, lastModified: isNaN(t) ? undefined : new Date(t), changeFrequency: 'monthly', priority: 0.7 })
  }
  if (shopOn) {
    out.push({ url: `${BASE}/cua-hang`, changeFrequency: 'daily', priority: 0.8 })
    for (const p of d?.products ?? []) out.push({ url: `${BASE}/san-pham/${p.slug}`, changeFrequency: 'weekly', priority: 0.6 })
  }
  return out
}
