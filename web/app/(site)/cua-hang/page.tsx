import Link from 'next/link'
import { notFound } from 'next/navigation'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'

export const metadata = { title: 'Cửa hàng — kit robot AI, mạch ESP32, linh kiện' }

type SP = Promise<{ c?: string; q?: string; sort?: string }>

export default async function Shop({ searchParams }: { searchParams: SP }) {
  const { c = '', q = '', sort = '' } = await searchParams
  const site = await getSite()
  if (site?.settings.shop_enabled === '0') notFound()
  const qs = new URLSearchParams()
  if (c) qs.set('category', c)
  if (q) qs.set('q', q)
  if (sort) qs.set('sort', sort)
  const [cats, prods] = await Promise.all([
    api<{ categories: Row[] }>('/api/shop/categories'),
    api<{ products: Row[] }>(`/api/shop/products?${qs}`),
  ])
  const s = site?.settings ?? {}
  const list = prods?.products ?? []
  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(c && { c }), ...(q && { q }), ...(sort && { sort }), ...over })
    for (const [k, v] of [...p]) if (!v) p.delete(k)
    const t = p.toString()
    return `/cua-hang${t ? `?${t}` : ''}`
  }
  return (
    <main id="main">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Cửa hàng' }]} />
          <h1>{s.shop_title || 'Cửa hàng'} <span>AI Học Dễ</span></h1>
          <p className="lead">{s.shop_lead}</p>
          <div className="toc">
            <Link href={href({ c: '' })} className={!c ? 'on' : ''}><Icon name="layers" /> Tất cả</Link>
            {(cats?.categories ?? []).map((k) => (
              <Link key={k.id} href={href({ c: k.slug })} className={c === k.slug ? 'on' : ''}><Icon name={resolveIcon(k.icon) || 'box'} /> {splitLabel(k.name).text} ({k.n})</Link>
            ))}
          </div>
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          <form className="shop-bar" action="/cua-hang" method="get" role="search">
            {c && <input type="hidden" name="c" value={c} />}
            <div className="field-search">
              <Icon name="search" />
              <input type="search" name="q" defaultValue={q} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" />
            </div>
            <select name="sort" defaultValue={sort} aria-label="Sắp xếp">
              <option value="">Mặc định</option><option value="new">Mới nhất</option>
              <option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option>
            </select>
            <button className="btn btn-ghost">Lọc</button>
          </form>
          {list.length ? (
            <div className="grid g4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          ) : (
            <div className="card empty">Chưa có sản phẩm phù hợp. {q || c ? <Link href="/cua-hang">Xem tất cả</Link> : 'Cửa hàng sắp cập nhật.'}</div>
          )}
        </div>
      </section>
    </main>
  )
}
