import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { resolveIcon, rich, splitLabel } from '@/lib/icons'
import { plain } from '@/lib/search'
import { dateVN } from '@/lib/text'
import { FwBuyBox, FwDetails } from '@/components/Fw'
import { FlasherScript, SerialStatus } from '@/components/Client'
import { FwTag } from '@/components/FirmwareFinder'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import BoardArt from '@/components/BoardArt'
import HashToFw from '@/components/HashToFw'
import ProductCard from '@/components/ProductCard'
import '../../../board.css'

type Data = { board: Row; firmwares: Row[]; products: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ fw?: string }> }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const d = await api<Data>(`/api/boards/${(await params).slug}`)
  if (!d) return {}
  const name = splitLabel(d.board.name).text
  const { fw } = await searchParams
  const f = d.firmwares.find((x) => x.slug === fw)
  return f
    ? { title: `${splitLabel(f.name).text} cho ${name}`, description: plain(f.summary).slice(0, 160) || d.board.summary, alternates: { canonical: `/mach/${d.board.slug}` } }
    : { title: `${name} — firmware`, description: d.board.summary, alternates: { canonical: `/mach/${d.board.slug}` } }
}

export default async function Board({ params, searchParams }: Props) {
  const d = await api<Data>(`/api/boards/${(await params).slug}`)
  if (!d) notFound()
  const { fw } = await searchParams
  const { board: b, firmwares: fws, products } = d
  const name = splitLabel(b.name).text
  const cur = fws.find((f) => f.slug === fw) ?? fws[0] ?? null
  const specs = [['Chip', b.chip], ['Màn hình', b.display], ['Flash', b.flash]].filter(([, v]) => v)
  return (
    <main id="main" className="board-page">
      {fws.length > 0 && <><FlasherScript /><HashToFw slugs={fws.map((f) => f.slug)} /></>}
      <div className="page-head slim">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Firmware', href: '/firmware' }, { label: name }]} />
        </div>
      </div>

      <section className="tight">
        <div className="wrap bpdp">
          {/* cột trái: "ảnh" mạch + thông số */}
          <div className="bpdp-media">
            <BoardArt b={b} f={cur} size="lg" />
            <table className="spec"><tbody>{specs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
            {products.length > 0 && (
              <div className="buy-board">
                <p className="dl-h">Chưa có mạch? Mua tại cửa hàng</p>
                {products.slice(0, 2).map((p) => (
                  <Link key={p.id} href={`/san-pham/${p.slug}`} className="mini">
                    <span className="dd-ico"><Icon name={resolveIcon(p.icon) || 'box'} /></span>
                    <span><b>{p.name}</b><small>{p.price > 0 ? `${Number(p.price).toLocaleString('vi-VN')} đ` : 'Miễn phí'}{p.in_stock ? '' : ' · tạm hết'}</small></span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* cột phải: tên mạch, chọn firmware (biến thể), khung nạp */}
          <div className="bpdp-info">
            <span className="pcard-cat">Mạch · {b.chip}</span>
            <h1 className="pdp-h">{name}</h1>
            {b.summary && <p className="bpdp-sum">{b.summary}</p>}

            {fws.length > 0 ? (
              <>
                <div className="variant-h">
                  <h2>Chọn firmware</h2>
                  <span>{fws.length} lựa chọn cho mạch này</span>
                </div>
                <div className="variants" role="radiogroup" aria-label="Chọn firmware">
                  {fws.map((f) => {
                    const on = cur?.id === f.id
                    return (
                      <Link key={f.id} href={`/mach/${b.slug}?fw=${f.slug}`} scroll={false} replace
                        className={`variant${on ? ' on' : ''}`} role="radio" aria-checked={on}>
                        <span className="v-radio" aria-hidden="true" />
                        <span className="dd-ico"><Icon name={resolveIcon(f.icon) || 'chip'} /></span>
                        <span className="v-main">
                          <b>{splitLabel(f.name).text}</b>
                          <small>v{f.version}{f.release_date ? ` · ${dateVN(f.release_date)}` : ''}</small>
                        </span>
                        <FwTag f={f} />
                      </Link>
                    )
                  })}
                </div>
                {cur && <div className="bpdp-buy" id={cur.slug}><FwBuyBox key={cur.id} f={cur} />{!cur.gated && cur.manifest && <SerialStatus />}</div>}
              </>
            ) : (
              <div className="card empty">Chưa có firmware cho mạch này — sắp cập nhật. Xem <Link href="/firmware">các mạch khác</Link>.</div>
            )}
          </div>
        </div>
      </section>

      {cur && (
        <section className="tight bpdp-more">
          <div className="wrap">
            <div className="fw-title">
              <span className="ico"><Icon name={resolveIcon(cur.icon) || 'chip'} /></span>
              <div><span className="pcard-cat">Chi tiết firmware</span><h2>{splitLabel(cur.name).text}</h2></div>
            </div>
            <FwDetails f={cur} />
          </div>
        </section>
      )}

      {b.body && (
        <section className="tight">
          <div className="wrap">
            <h2 className="finder-h">Về mạch này</h2>
            <div className="board-body prose" dangerouslySetInnerHTML={{ __html: rich(b.body) }} />
          </div>
        </section>
      )}

      {products.length > 2 && (
        <section className="tight">
          <div className="wrap">
            <h2 className="finder-h">Mua mạch / kit này</h2>
            <div className="grid g4">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
          </div>
        </section>
      )}

    </main>
  )
}
