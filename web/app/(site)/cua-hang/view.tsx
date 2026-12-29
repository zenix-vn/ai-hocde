import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { api, getSite, type Row } from '@/lib/api'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'
import ForYou from '@/components/ForYou'
import { loadGraph } from '@/lib/cross'
import { sellerOf } from '@/lib/seller'
import { SellerStrip } from '@/components/Seller'
import { AutoSubmit } from '@/components/Mobile'

export const metadata = { title: 'Cửa hàng mạch ESP32, kit, linh kiện, firmware', alternates: { canonical: '/cua-hang' } }

type SP = Promise<{ c?: string; q?: string; sort?: string; mach?: string; loai?: string }>

export default async function Shop({ searchParams }: { searchParams: SP }) {
  const { c = '', q = '', sort = '', mach = '', loai = '' } = await searchParams
  const site = await getSite()
  if (site?.settings.shop_enabled === '0') notFound()
  const qs = new URLSearchParams()
  if (c) qs.set('category', c)
  if (q) qs.set('q', q)
  if (sort) qs.set('sort', sort)
  const [cats, prods, g] = await Promise.all([
    api<{ categories: Row[] }>('/api/shop/categories'),
    api<{ products: Row[] }>(`/api/shop/products?${qs}`),
    loadGraph().catch(() => null),
  ])
  const s = site?.settings ?? {}
  // Lọc thêm phía Next (API chưa hỗ trợ): theo mạch tương thích và loại hàng.
  const board = g?.boards.find((b) => b.slug === mach)
  const list = (prods?.products ?? []).filter((p) =>
    (!board || g!.pBoards.get(Number(p.id))?.has(Number(board.id))) &&
    (!loai || (loai === 'so') === (Number(p.firmware_id) > 0)))
  const boardsWithGoods = (g?.boards ?? []).filter((b) => g!.products.some((p) => g!.pBoards.get(Number(p.id))?.has(Number(b.id))))
  const href = (over: Record<string, string>) => {
    const p = new URLSearchParams({ ...(c && { c }), ...(q && { q }), ...(sort && { sort }), ...(mach && { mach }), ...(loai && { loai }), ...over })
    for (const [k, v] of [...p]) if (!v) p.delete(k)
    const t = p.toString()
    return `/cua-hang${t ? `?${t}` : ''}`
  }
  return (
    <main id="main" className="shop-page">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Cửa hàng' }]} />
          <h1>{s.shop_title || 'Cửa hàng'} <span>AI Học Dễ</span></h1>
          <RichText className="lead" html={s.shop_lead} />
          <SellerStrip x={sellerOf(s)} />
          <div className="toc">
            {/* prefetch={false}: trang lọc dựng theo từng lượt gọi, tải trước cả dãy làm nặng server. NavProgress vẫn tải trước khi khách rê/chạm. */}
            <Link prefetch={false} href={href({ c: '' })} className={!c ? 'on' : ''}><Icon name="layers" /> Tất cả</Link>
            {(cats?.categories ?? []).map((k) => (
              <Link key={k.id} prefetch={false} href={href({ c: k.slug })} className={c === k.slug ? 'on' : ''}><Icon name={resolveIcon(k.icon) || 'box'} /> {splitLabel(k.name).text} ({k.n})</Link>
            ))}
          </div>
        </div>
      </div>
      {!c && !q && !mach && !loai && !sort && <ForYou place="shop" title="Dành cho bạn" need="history" recent />}
      <section className="tight">
        <div className="wrap">
          <form className="shop-bar" action="/cua-hang" method="get" role="search">
            {c && <input type="hidden" name="c" value={c} />}
            <div className="field-search">
              <Icon name="search" />
              <input type="search" name="q" defaultValue={q} placeholder="Tìm sản phẩm…" aria-label="Tìm sản phẩm" />
            </div>
            {/* .shop-sel: máy tính "display: contents" (bố cục như cũ); điện thoại thành hàng cuộn ngang */}
            <div className="shop-sel">
            {boardsWithGoods.length > 0 && (
              <select name="mach" defaultValue={mach} aria-label="Dùng với mạch">
                <option value="">Dùng với mọi mạch</option>
                {boardsWithGoods.map((b) => <option key={b.id} value={b.slug}>{splitLabel(b.name).text}</option>)}
              </select>
            )}
            <select name="loai" defaultValue={loai} aria-label="Loại hàng">
              <option value="">Mọi loại</option><option value="phan-cung">Phần cứng</option><option value="so">Firmware / phần mềm</option>
            </select>
            <select name="sort" defaultValue={sort} aria-label="Sắp xếp">
              <option value="">Mặc định</option><option value="new">Mới nhất</option>
              <option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option>
            </select>
            <button className="btn btn-ghost">Lọc</button>
            </div>
            <AutoSubmit />
          </form>
          {(board || loai) && (
            <p className="muted filter-on">
              Đang lọc: {board && <Link href={href({ mach: '' })} className="chip">Vừa {splitLabel(board.name).text} <Icon name="close" /></Link>}{' '}
              {loai && <Link href={href({ loai: '' })} className="chip">{loai === 'so' ? 'Firmware / phần mềm' : 'Phần cứng'} <Icon name="close" /></Link>}
              {board && <> · <Link href={`/mach/${board.slug}`}>Xem firmware cho mạch này</Link></>}
            </p>
          )}
          {list.length > 0 && <p className="shop-count m-only">{list.length} sản phẩm</p>}
          {list.length ? (
            <div className="grid g4">{list.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          ) : (
            <div className="card empty">Chưa có sản phẩm phù hợp. {q || c || mach || loai ? <Link href="/cua-hang">Xem tất cả</Link> : 'Cửa hàng sắp cập nhật.'}</div>
          )}
        </div>
      </section>
    </main>
  )
}
