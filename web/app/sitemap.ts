import type { MetadataRoute } from 'next'
import { api, getSite, type Row } from '@/lib/api'

const BASE = 'https://ai.hocde.vn'
export const dynamic = 'force-dynamic'

type Data = { boards: Row[]; pages: Row[]; products: Row[]; articles?: Row[]; parts?: Row[]; builds?: Row[]; lessons?: Row[]; topics?: Row[]; about?: string }

const time = (v: unknown) => { const t = Date.parse(String(v ?? '').replace(' ', 'T')); return isNaN(t) ? 0 : t }
const date = (t: number) => (t > 0 ? new Date(t) : undefined)
/** Trang danh sách: ngày sửa là ngày của mục mới sửa nhất trong danh sách. */
const latest = (...lists: (Row[] | undefined)[]) => Math.max(0, ...lists.flatMap((l) => (l ?? []).map((r) => time(r.updated_at))))

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, d] = await Promise.all([getSite(), api<Data>('/api/sitemap')])
  const shopOn = site?.settings.shop_enabled !== '0'
  const products = shopOn ? d?.products ?? [] : []
  const out: MetadataRoute.Sitemap = [
    { url: `${BASE}/`, lastModified: date(latest(d?.boards, d?.pages, d?.articles, d?.parts, d?.builds, d?.lessons, products)), changeFrequency: 'weekly', priority: 1 },
    { url: `${BASE}/gioi-thieu`, lastModified: date(time(d?.about)), changeFrequency: 'monthly', priority: 0.6 },
    { url: `${BASE}/firmware`, lastModified: date(latest(d?.boards)), changeFrequency: 'weekly', priority: 0.9 },
  ]
  const add = (base: string, rows: Row[] | undefined, changeFrequency: 'weekly' | 'monthly', priority: number) => {
    for (const r of rows ?? []) out.push({ url: `${BASE}${base}/${r.slug}`, lastModified: date(time(r.updated_at)), changeFrequency, priority })
  }
  add('/mach', d?.boards, 'weekly', 0.8)
  add('', d?.pages, 'monthly', 0.7)
  add('/chu-de', d?.topics, 'weekly', 0.8)
  // Kênh kiến thức: chỉ thêm trang danh sách khi đã có nội dung đang hiện.
  const kb: [string, Row[] | undefined, number][] = [['kien-thuc', d?.articles, 0.7], ['linh-kien', d?.parts, 0.5], ['tu-build', d?.builds, 0.7], ['hoc-lap-trinh', d?.lessons, 0.8]]
  for (const [base, rows, pr] of kb) {
    if (!rows?.length) continue
    out.push({ url: `${BASE}/${base}`, lastModified: date(latest(rows)), changeFrequency: 'weekly', priority: 0.8 })
    add(`/${base}`, rows, 'monthly', pr)
  }
  if (site?.settings.ctv_on === '1') out.push({ url: `${BASE}/cong-tac-vien`, changeFrequency: 'monthly', priority: 0.4 })
  if (shopOn) {
    out.push({ url: `${BASE}/cua-hang`, lastModified: date(latest(products)), changeFrequency: 'daily', priority: 0.8 })
    add('/san-pham', products, 'weekly', 0.6)
  }
  return out
}
