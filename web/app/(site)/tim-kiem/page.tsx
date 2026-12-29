import Link from 'next/link'
import type { Metadata } from 'next'
import { searchContent, type Row } from '@/lib/api'
import { matches, plain } from '@/lib/search'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { loadGraph, ROLES, type Role } from '@/lib/cross'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard from '@/components/ProductCard'
import { FirmwareList } from '@/components/Cross'
import { ArticleCard, BuildCard } from '@/components/Kb'
import { EvOnce } from '@/components/EvTracker'

type SP = Promise<{ q?: string }>

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const { q = '' } = await searchParams
  return { title: q ? `Tìm “${q.slice(0, 60)}”` : 'Tìm kiếm', robots: { index: false, follow: true } }
}

/** Danh sách gọn: biểu tượng, tên, dòng phụ. */
function Links({ id, title, rows }: { id: string; title: string; rows: { href: string; icon: string; name: string; sub: string; tag?: string }[] }) {
  if (!rows.length) return null
  return (
    <div className="sr-block" id={id}>
      <h2 className="finder-h">{title} <small className="muted">({rows.length})</small></h2>
      <div className="xfw-list">
        {rows.map((r) => (
          <Link key={r.href} href={r.href} className="xfw-item">
            <span className="dd-ico"><Icon name={r.icon} /></span>
            <span className="xfw-main"><b>{r.name}</b>{r.sub && <small>{r.sub}</small>}</span>
            {r.tag && <span className="xfw-tag free">{r.tag}</span>}
            <Icon name="chevron-right" />
          </Link>
        ))}
      </div>
    </div>
  )
}

const SUGGEST = ['đồng hồ', 'dẫn đường Waze', 'ESP32-C3', 'màn 3.5', 'LED', 'máy in', 'vỏ in 3D', 'cảm biến', 'Wi-Fi']

/** Tìm một lần trên cả cửa hàng, bài viết, bài học, firmware và mạch (không dấu: "dong ho" khớp "Đồng hồ"). */
export default async function Search({ searchParams }: { searchParams: SP }) {
  const q = String((await searchParams).q ?? '').trim().slice(0, 80)
  const [g, found] = await Promise.all([loadGraph().catch(() => null), searchContent(q)])
  const c = found ?? { articles: [], lessons: [], builds: [], parts: [], pages: [] }
  const lost = !found || !g // chưa tải đủ: đừng báo nhầm là không có kết quả, đừng ghi vào thống kê
  const prods: Row[] = q && g ? g.products.filter((p) => matches(q, [p.name, p.summary, p.sku, p.category_name, ROLES[p.role as Role]?.many])) : []
  const fws: Row[] = q && g ? g.firmwares.filter((f) => matches(q, [f.name, plain(f.summary), f.board_name, f.board_chip, f.board_display, f.slug])) : []
  const boards: Row[] = q && g ? g.boards.filter((b) => matches(q, [b.name, b.summary, b.chip, b.display, b.slug])) : []
  const news = c.articles.length + c.lessons.length + c.builds.length + c.pages.length
  const total = prods.length + fws.length + boards.length + news + c.parts.length
  // Lối tắt tới từng nhóm kết quả: khách tìm kiến thức không phải cuộn qua hết sản phẩm.
  const groups = [['san-pham', 'Sản phẩm', prods.length], ['bai-viet', 'Bài viết', c.articles.length], ['bai-hoc', 'Bài học lập trình', c.lessons.length], ['tu-lam', 'Tự làm', c.builds.length],
    ['huong-dan', 'Hướng dẫn', c.pages.length], ['firmware', 'Firmware', fws.length], ['mach', 'Mạch', boards.length], ['linh-kien', 'Linh kiện', c.parts.length]].filter((x) => x[2]) as [string, string, number][]
  // Đưa sản phẩm phần cứng lên trước sản phẩm số khi cùng khớp
  prods.sort((a, b) => Number(Number(a.firmware_id) > 0) - Number(Number(b.firmware_id) > 0) || Number(b.in_stock) - Number(a.in_stock))
  return (
    <main id="main">
      {q && !lost && <EvOnce k="search" l={q} n={total} />}
      <div className="page-head slim">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tìm kiếm' }]} />
          <h1>{q ? <>Kết quả cho <span>“{q}”</span></> : <>Tìm <span>kiếm</span></>}</h1>
          <form className="shop-bar" action="/tim-kiem" method="get" role="search" style={{ marginBottom: 0 }}>
            <div className="field-search"><Icon name="search" /><input type="search" name="q" defaultValue={q} placeholder="Sản phẩm, firmware, bài viết, linh kiện…" aria-label="Từ khoá" autoFocus={!q} /></div>
            <button className="btn btn-primary">Tìm</button>
          </form>
          {q && <p className="muted" style={{ marginTop: 12 }}>{total ? `${total} kết quả` : lost ? '' : 'Không có kết quả.'}</p>}
          {q && lost && <p className="muted">Một phần kết quả chưa tải được. <a href={`/tim-kiem?q=${encodeURIComponent(q)}`}>Thử lại</a></p>}
          {groups.length > 1 && <nav className="toc sr-jump" aria-label="Nhóm kết quả">{groups.map(([id, t, n]) => <a key={id} href={`#${id}`}>{t} ({n})</a>)}</nav>}
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          {(!q || (!total && !lost)) && (
            <div className="card empty">
              <p style={{ marginTop: 0 }}>{q ? 'Thử từ khoá ngắn hơn, hoặc gõ tên chip / màn hình (vd. “C3”, “ST7789”).' : 'Gõ tên sản phẩm, firmware, mạch hoặc điều bạn muốn tìm hiểu.'}</p>
              <div className="toc" style={{ justifyContent: 'center' }}>
                {SUGGEST.map((s) => <Link key={s} href={`/tim-kiem?q=${encodeURIComponent(s)}`}><Icon name="search" /> {s}</Link>)}
              </div>
            </div>
          )}
          {prods.length > 0 && (
            <div className="sr-block" id="san-pham">
              <div className="sec-row"><h2 className="finder-h">Sản phẩm <small className="muted">({prods.length})</small></h2><Link href={`/cua-hang?q=${encodeURIComponent(q)}`}>Lọc trong cửa hàng <Icon name="arrow-right" /></Link></div>
              <div className="grid g4">{prods.slice(0, 12).map((p) => <ProductCard key={p.id} p={p} />)}</div>
            </div>
          )}
          {c.articles.length > 0 && (
            <div className="sr-block" id="bai-viet">
              <h2 className="finder-h">Bài viết <small className="muted">({c.articles.length})</small></h2>
              <div className="grid g3">{c.articles.slice(0, 12).map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
              {c.articles.length > 12 && <p><Link href="/kien-thuc">Xem tất cả bài viết <Icon name="arrow-right" /></Link></p>}
            </div>
          )}
          <Links id="bai-hoc" title="Bài học lập trình" rows={c.lessons.map((l) => ({ href: `/hoc-lap-trinh/${l.slug}`, icon: resolveIcon(l.icon) || 'terminal', name: l.title, sub: plain(l.summary), tag: `${l.minutes} phút` }))} />
          {c.builds.length > 0 && (
            <div className="sr-block" id="tu-lam">
              <h2 className="finder-h">Tự làm <small className="muted">({c.builds.length})</small></h2>
              <div className="grid g3">{c.builds.map((b) => <BuildCard key={b.slug} b={b} />)}</div>
            </div>
          )}
          <Links id="huong-dan" title="Hướng dẫn" rows={c.pages.map((p) => ({ href: `/${p.slug}`, icon: 'book', name: p.title, sub: '' }))} />
          {fws.length > 0 && <div className="sr-block" id="firmware"><FirmwareList fws={fws} title={`Firmware (${fws.length})`} /></div>}
          {boards.length > 0 && (
            <div className="sr-block" id="mach">
              <h2 className="finder-h">Mạch <small className="muted">({boards.length})</small></h2>
              <div className="xfw-list">
                {boards.map((b) => (
                  <Link key={b.id} href={`/mach/${b.slug}`} className="xfw-item">
                    <span className="dd-ico"><Icon name={resolveIcon(b.icon) || 'board'} /></span>
                    <span className="xfw-main"><b>{splitLabel(b.name).text}</b><small>{[b.chip, b.display].filter(Boolean).join(' · ')}</small></span>
                    <span className="xfw-tag free">{(b._fws as Row[]).length ? `${(b._fws as Row[]).length} firmware` : 'Sắp có'}</span>
                    <Icon name="chevron-right" />
                  </Link>
                ))}
              </div>
            </div>
          )}
          <Links id="linh-kien" title="Thư viện linh kiện" rows={c.parts.map((p) => ({ href: `/linh-kien/${p.slug}`, icon: resolveIcon(p.icon) || 'chip', name: p.name, sub: p.kind_name }))} />
        </div>
      </section>
    </main>
  )
}
