import { toHtml } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Reviews from '@/components/Reviews'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { resolveIcon, rich, splitLabel } from '@/lib/icons'
import { plain } from '@/lib/search'
import { affPrice, dateVN } from '@/lib/text'
import { FwBuyBox, FwDetails } from '@/components/Fw'
import { SerialStatus } from '@/components/Client'
import { FlasherScript } from '@/components/Flasher'
import { FwTag } from '@/components/FirmwareFinder'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import BoardArt from '@/components/BoardArt'
import { MediaGallery } from '@/components/MediaGallery'
import { lines as mediaLines, toMedia } from '@/lib/video'
import HashToFw from '@/components/HashToFw'
import { GroupStrip } from '@/components/Nudge'
import ForYou from '@/components/ForYou'
import { CrossPanel, RelatedGroups } from '@/components/Cross'
import { byRole, loadGraph, slim, suggest } from '@/lib/cross'
import '../../../board.css'
import { seoTitle } from '@/lib/seller'

type Data = { board: Row; firmwares: Row[]; products: Row[] }
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ fw?: string }> }

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const d = await api<Data>(`/api/boards/${(await params).slug}`)
  if (!d) return {}
  const name = splitLabel(d.board.name).text
  const { fw } = await searchParams
  const f = d.firmwares.find((x) => x.slug === fw)
  return f
    ? { title: seoTitle(`${splitLabel(f.name).text} cho ${name}`), description: plain(f.summary).slice(0, 160) || plain(d.board.summary), alternates: { canonical: `/mach/${d.board.slug}` } }
    : { title: seoTitle(String(name), ' — firmware'), description: plain(d.board.summary), alternates: { canonical: `/mach/${d.board.slug}` } }
}

export default async function Board({ params, searchParams }: Props) {
  const d = await api<Data>(`/api/boards/${(await params).slug}`)
  if (!d) notFound()
  const { fw } = await searchParams
  const { board: b, firmwares: fws, products } = d
  const name = splitLabel(b.name).text
  const cur = fws.find((f) => f.slug === fw) ?? fws[0] ?? null
  const fwMedia = cur ? toMedia(mediaLines(cur.media)) : []
  const specs = [['Chip', b.chip], ['Màn hình', b.display], ['Flash', b.flash]].filter(([, v]) => v)
  // Phần cứng cho mạch + firmware đang chọn: kit, mạch, vỏ in 3D (đúng firmware), linh kiện.
  const g = await loadGraph().catch(() => null)
  const picks = g ? suggest(g, { boards: [b.id], firmwares: cur ? [cur.id] : [] }).filter((x) => x.role !== 'firmware') : []
  const top = byRole(picks, 2)
  const topIds = new Set(top.flatMap((x) => x.items.map((i) => i.id)))
  const more = byRole(picks.filter((x) => !topIds.has(x.id)))
  const owned = picks.some((x) => x.role === 'kit' || x.role === 'board' || x.role === 'device')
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
            {fwMedia.length > 0
              ? <MediaGallery key={cur?.id} items={fwMedia} alt={splitLabel(String(cur?.name ?? name)).text} />
              : <BoardArt b={b} f={cur} size="lg" />}
            <table className="spec"><tbody>{specs.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
            {!g && products.length > 0 && (
              <div className="buy-board">
                <p className="dl-h">Chưa có mạch? Mua tại cửa hàng</p>
                {products.slice(0, 2).map((p) => (
                  <Link key={p.id} href={`/san-pham/${p.slug}`} className="mini">
                    <span className="dd-ico"><Icon name={resolveIcon(p.icon) || 'box'} /></span>
                    <span><b>{p.name}</b><small>{Number(p.affiliate) ? affPrice(Number(p.price)) : p.price > 0 ? `${Number(p.price).toLocaleString('vi-VN')} đ` : 'Miễn phí'}{p.in_stock ? '' : ' · tạm hết'}</small></span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* cột phải: tên mạch, chọn firmware (biến thể), khung nạp */}
          <div className="bpdp-info">
            <span className="pcard-cat">Mạch · {b.chip}</span>
            <h1 className="pdp-h">{name}</h1>
            <RichText className="bpdp-sum" html={b.summary} />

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
                {top.length > 0 && (
                  <CrossPanel id="mua-phan-cung" title={owned ? 'Chưa có mạch? Mua bộ chạy được ngay' : 'Phụ kiện cho firmware này'}
                    lead={cur ? `Phần cứng chạy ${splitLabel(cur.name).text}` : undefined}
                    groups={top.map((x) => ({ role: x.role, items: x.items.map(slim) }))} />
                )}
              </>
            ) : (
              <div className="card empty">Chưa có firmware cho mạch này — sắp cập nhật. Xem <Link href="/firmware">các mạch khác</Link>.</div>
            )}
          </div>
        </div>
      </section>

      <ForYou key={cur?.id ?? 0} place="board" ctx={cur ? `firmware:${cur.id}` : `board:${b.id}`} title="Khách xem trang này còn quan tâm"
        exclude={[...topIds, ...more.flatMap((x) => x.items.map((i) => i.id))].map(Number)} />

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

      {cur && (
        <section className="tight">
          <div className="wrap"><Reviews key={cur.id} type="firmware" id={Number(cur.id)} title={`Đánh giá ${splitLabel(cur.name).text}`} /></div>
        </section>
      )}

      {b.body && (
        <section className="tight">
          <div className="wrap">
            <h2 className="finder-h">Về mạch này</h2>
            <div className="board-body prose" dangerouslySetInnerHTML={{ __html: rich(toHtml(b.body)) }} />
          </div>
        </section>
      )}

      {more.length > 0 && (
        <section className="tight">
          <div className="wrap"><RelatedGroups groups={more} title="Thêm phụ kiện cho mạch này" /></div>
        </section>
      )}

      <div className="wrap"><GroupStrip place="board" /></div>
    </main>
  )
}
