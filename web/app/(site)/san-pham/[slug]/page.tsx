import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { CtvUrl } from '@/components/CtvCapture'
import { ctvPath } from '@/lib/ctv-link'
import { EditTarget } from '@/components/QuickEdit'
import type { Metadata } from 'next'
import { api, buildSlugs, getSite, type Row } from '@/lib/api'
import { abs, returnPolicyLd, sellerLd, sellerOf, seoTitle } from '@/lib/seller'
import { SellerBox } from '@/components/Seller'
import { formatVnd, lines, preorderWhen } from '@/lib/text'
import { rich } from '@/lib/icons'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import ProductCard, { Price } from '@/components/ProductCard'
import { AddToCart, BuyBar } from '@/components/Cart'
import { ShopeeBarButton, ShopeeButton } from '@/components/Shopee'
import { isAff, shopeeUrl } from '@/lib/shopee'
import Bundle from '@/components/Bundle'
import TrackView from '@/components/TrackView'
import { AddonList, AddonScope } from '@/components/Addons'
import { ProductGallery, VariantBuy, VariantScope, type Variant } from '@/components/Variants'
import { CrossPanel, FirmwareList, RelatedGroups } from '@/components/Cross'
import { bundle, byRole, firmwaresFor, loadGraph, roleOf, slim, suggest } from '@/lib/cross'
import Reviews from '@/components/Reviews'
import { GroupStrip } from '@/components/Nudge'
import ForYou from '@/components/ForYou'
import { ExpandMobile } from '@/components/Mobile'

const OG_DEFAULT = '/og-default.png'
type Data = { product: Row; related: Row[]; variants?: Variant[]; addons?: Row[] }

// ISR: dựng sẵn lúc build, sản phẩm mới thì dựng ở lượt xem đầu, rồi giữ trong cache (làm mới nền mỗi 60 giây, admin lưu là xoá ngay — lib/api.ts).
// Link có mã CTV được next.config.ts chuyển về "i.<id>"; riêng bot Facebook nhận "i.<id>.<mã>" để thẻ chia sẻ giữ nguyên link có mã.
function target(slug: string) {
  const m = /^(i\.\d+)\.(\d{5,12})$/.exec(slug)
  return { key: m ? m[1] : slug, code: m ? m[2] : '' }
}
export const generateStaticParams = () => buildSlugs('products')

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { key, code } = target((await params).slug)
  const d = await api<Data>(`/api/shop/products/${key}`)
  if (!d) return {}
  const p = d.product
  const share = code ? ctvPath(String(p.slug), Number(p.id), code) : ''
  return { title: seoTitle(String(p.name)), description: plainText(p.summary) || undefined, openGraph: { ...(share && { url: abs(share) }), type: 'website', locale: 'vi_VN', siteName: 'AI Học Dễ', title: p.name, description: plainText(p.summary) || undefined, images: [{ url: abs(p.card_image || p.image || OG_DEFAULT), alt: String(p.name) }] }, twitter: { card: 'summary_large_image', images: [abs(p.card_image || p.image || OG_DEFAULT)] }, alternates: { canonical: share || `/san-pham/${p.slug}` } }
}

export default async function Product({ params }: { params: Promise<{ slug: string }> }) {
  const [d, site] = await Promise.all([api<Data>(`/api/shop/products/${target((await params).slug).key}`), getSite()])
  if (!d) notFound()
  const seller = sellerOf(site?.settings)
  const { product: p, related } = d
  const variants = d.variants ?? []
  const hasVar = variants.length > 0
  const addons = d.addons ?? []
  const addonIds = new Set(addons.map((a) => Number(a.id)))
  const role = roleOf(p)
  const digital = p.firmware_id > 0
  const aff = isAff(p) // chỉ bán qua link Shopee của người khác: không giỏ hàng, không cam kết người bán
  const shopee = shopeeUrl(p)
  // Gợi ý chéo: lỗi thì trang vẫn hiện như cũ (dùng "related" của API).
  const [g, rs] = await Promise.all([
    loadGraph().catch(() => null),
    api<{ count: number; avg: number }>(`/api/reviews/summary?type=product&id=${p.id}`).catch(() => null),
  ])
  // Phụ kiện mua kèm đã có khối riêng ngay dưới nút mua → không lặp lại ở gói "mua cùng"/liên quan.
  const picks = g ? suggest(g, { products: [p.id] }).filter((x) => !addonIds.has(Number(x.id))) : []
  const fws = g && !digital ? firmwaresFor(g, { products: [p.id] }) : []
  // Phần cứng: gói "mua cùng". Firmware: khung "chưa có phần cứng?" ngay dưới nút nhận.
  // Gói "mua cùng": món có phân loại được chọn ngay trong gói (món chính dùng phân loại đang chọn ở trên).
  const pack = !digital && !aff && p.in_stock ? bundle(picks, p) : []
  const hw = digital ? byRole(picks.filter((x) => x.role !== 'firmware'), 3) : []
  const shown = new Set([...pack, ...hw.flatMap((h) => h.items)].map((x) => x.id))
  const groups = byRole(picks.filter((x) => !shown.has(x.id)))
  const freeFw = fws.filter((f) => !(Number(f.gated) && Number(f.sale_price) > 0))
  const specs = lines(p.specs, 2)
  const gallery = String(p.gallery || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)
  const images = [p.image, ...gallery].filter(Boolean).map((u) => abs(String(u)))
  // Sửa nhanh đổi ảnh / phân loại / mua kèm → dựng lại khối mua hàng (state bên trong khởi tạo theo dữ liệu lần đầu).
  const shape = JSON.stringify([p.image, gallery, p.opt1_name, p.opt2_name, variants.map((v) => [v.id, v.opt1, v.opt2, v.image]), [...addonIds], pack.map((x) => x.id)])
  const url = abs(`/san-pham/${p.slug}`)
  const avail = Number(p.preorder) === 1 ? 'https://schema.org/PreOrder' : p.in_stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
  // Người bán, đổi trả, phí giao — chỉ cho hàng vật lý (firmware là sản phẩm số).
  const physical = digital || aff ? {} : {
    seller: sellerLd(seller), hasMerchantReturnPolicy: returnPolicyLd(seller),
    shippingDetails: { '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'VN' },
      shippingRate: { '@type': 'MonetaryAmount', currency: 'VND', value: seller.freeOver && Number(p.price) >= seller.freeOver ? 0 : seller.shipFee } },
  }
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, sku: p.sku || undefined, description: plainText(p.summary) || undefined,
    image: images.length ? images : undefined, url,
    aggregateRating: rs && rs.count > 0 ? { '@type': 'AggregateRating', ratingValue: rs.avg, reviewCount: rs.count, bestRating: 5, worstRating: 1 } : undefined,
    offers: aff && Number(p.price) <= 0 ? undefined : hasVar && !aff
      ? { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: p.price, highPrice: p.price_max, offerCount: variants.length, availability: avail, url, ...physical }
      : { '@type': 'Offer', priceCurrency: 'VND', price: p.price, availability: avail, url, ...physical },
  }
  return (
    <main id="main" className="pdp-page">
      <CtvUrl id={Number(p.id)} slug={String(p.slug)} />
      <EditTarget res="products" id={Number(p.id)} />
      {/* Google báo lỗi Product thiếu cả giá lẫn đánh giá (hàng affiliate chưa ghi giá) → không khai báo. */}
      {(ld.offers || ld.aggregateRating) && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />}
      <TrackView event="view_item" params={{ currency: 'VND', value: Number(p.price), items: [{ item_id: String(p.id), item_name: String(p.name), item_category: p.category_name || undefined, price: Number(p.price) }] }} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[
            { label: 'Trang chủ', href: '/' }, { label: 'Cửa hàng', href: '/cua-hang' },
            ...(p.category_slug ? [{ label: p.category_name, href: `/cua-hang?c=${p.category_slug}` }] : []),
            { label: p.name },
          ]} />
        </div>
      </div>
      <section className="tight">
        <VariantScope key={shape} p={p} variants={variants}>
        <div className="wrap pdp">
          <div>
            <ProductGallery p={p} />
          </div>
          <div>
            <AddonScope addons={addons}>
            <h1 className="pdp-h">{p.name}</h1>
            {rs && rs.count > 0 && (
              <a className="pdp-rate m-only" href="#danh-gia">
                <span className="pdp-stars" aria-hidden="true">★</span> <b>{Number(rs.avg).toFixed(1)}</b> · {rs.count} đánh giá
              </a>
            )}
            {aff ? <>
              <Price p={p} />
              {p.summary && <RichText className="lead pdp-sum" html={p.summary} />}
              <ShopeeButton p={p} main />
              <p className="muted small aff-note">Đây là link tiếp thị liên kết: sản phẩm do người bán khác trên Shopee bán, giao hàng và bảo hành. AI Học Dễ có thể nhận hoa hồng, giá bạn trả không đổi.</p>
              <BuyBar><ShopeeButton p={p} className="btn btn-shopee main mbuy-main" /></BuyBar>
            </> : hasVar ? (
              <VariantBuy p={p}>{p.summary && <RichText className="lead pdp-sum" html={p.summary} />}{!digital && <Preorder p={p} />}</VariantBuy>
            ) : <>
            {p.sku && <div className="muted">Mã: {p.sku}</div>}
            <Price p={p} />
            {p.firmware_id > 0
              ? <p className="stock ok">{p.price > 0 ? 'Sản phẩm số — tải về sau khi thanh toán được xác nhận' : 'Miễn phí — tải về ngay sau khi nhận'}</p>
              : Number(p.preorder) === 1 ? null : <p className={p.in_stock ? 'stock ok' : 'stock out'}>
                {p.in_stock ? <><Icon name="check-circle" /> {p.track_stock && p.stock <= 5 ? `Chỉ còn ${p.stock} sản phẩm` : 'Còn hàng'}</> : 'Hết hàng'}
              </p>}
            {p.summary && <RichText className="lead pdp-sum" html={p.summary} />}
            {!digital && <Preorder p={p} />}
            <AddToCart id={p.id} pre={!digital && Number(p.preorder) === 1} disabled={!p.in_stock} big={!(p.firmware_id > 0)} digital={p.firmware_id > 0} free={p.price <= 0} bar
              outBar={shopee ? <ShopeeButton p={p} className="btn btn-shopee main mbuy-main" /> : undefined} barExtra={<ShopeeBarButton p={p} />} />
            <ShopeeButton p={p} main={!p.in_stock} />
            </>}
            <AddonList addons={addons} tick={!digital && !aff} />
            </AddonScope>
            {!aff && <SellerBox x={seller} digital={digital} />}
            {!digital && fws.length > 0 && (
              <a className="callout fw-hint" href="#firmware">
                <b>{freeFw.length === fws.length ? `${fws.length} firmware miễn phí` : freeFw.length ? `${fws.length} firmware (${freeFw.length} miễn phí)` : `${fws.length} firmware`}</b> chạy được trên sản phẩm này — nạp ngay trên trình duyệt, không cần cài phần mềm. <span className="nowrap">Xem firmware <Icon name="arrow-right" /></span>
              </a>
            )}
            {!digital && !fws.length && p.board_slug && (
              <div className="callout"><b>Firmware:</b> có sẵn firmware & hướng dẫn nạp cho <Link href={`/mach/${p.board_slug}`}>{p.board_name}</Link>.</div>
            )}
            {hw.length > 0 && (
              <CrossPanel title="Chưa có phần cứng?" lead="Chọn mạch hoặc bộ kit chạy được firmware này" groups={hw.map((x) => ({ role: x.role, items: x.items.map(slim) }))} />
            )}
            {specs.length > 0 && <table><tbody>{specs.map(([k, v], i) => <tr key={i}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>}
          </div>
        </div>
        {p.body && <div className="wrap"><ExpandMobile><div className="prose pdp-body" style={{ marginTop: 34 }} dangerouslySetInnerHTML={{ __html: rich(p.body) }} /></ExpandMobile></div>}
        {pack.length > 0 && <div className="wrap" style={{ marginTop: 40 }}><Bundle main={slim({ ...p, role, reason: '', variants })} items={pack.map(slim)} /></div>}
        </VariantScope>
        {fws.length > 0 && <div className="wrap" id="firmware" style={{ marginTop: 40 }}><FirmwareList fws={fws} /></div>}
        <ForYou place="product" ctx={`product:${p.id}`} title="Có thể bạn cũng cần"
          exclude={[...pack, ...addons, ...hw.flatMap((h) => h.items), ...(groups.length ? groups.flatMap((x) => x.items) : related)].map((x) => Number(x.id))} />
        <div className="wrap" style={{ marginTop: 40 }}><Reviews type="product" id={Number(p.id)} title={digital ? 'Đánh giá firmware' : 'Đánh giá sản phẩm'} /></div>
        <div className="wrap" style={{ marginTop: 40 }}>
          {groups.length > 0
            ? <RelatedGroups groups={groups} title={digital ? 'Có thể bạn cũng cần' : 'Phụ kiện & sản phẩm liên quan'} />
            : related.length > 0 && (
              <><div className="sec-head"><h2>Sản phẩm liên quan</h2></div>
                <div className="grid g4">{related.map((r) => <ProductCard key={r.id} p={r} />)}</div></>
            )}
        </div>
        <div className="wrap"><GroupStrip place="product" /></div>
      </section>
    </main>
  )
}

/** Hàng đặt trước / cần đặt cọc: nói rõ trước khi khách bấm mua. */
function Preorder({ p }: { p: Row }) {
  const pre = Number(p.preorder) === 1
  const dep = Number(p.deposit) || 0
  if (!pre && dep <= 0) return null
  const when = preorderWhen(p.preorder_note)
  return (
    <div className="pre-box">
      <div className="pre-head">
        {pre && <span className="badge-pre">Hàng đặt trước</span>}
        {dep > 0 && <b>Đặt cọc {formatVnd(dep)} / sản phẩm</b>}
      </div>
      {pre && <>
        <p><b>Sản phẩm chưa có sẵn để giao ngay.</b> Bạn đặt trước, khi có hàng cửa hàng mới gửi cho bạn.</p>
        <p>{when ? <><Icon name="clock" /> {when}, chưa tính thời gian vận chuyển.</> : 'Cửa hàng sẽ báo thời gian có hàng sau khi nhận đơn.'}</p>
      </>}
      {dep > 0 && <p className="muted small">Đặt hàng → chuyển khoản tiền cọc qua mã VietQR → cửa hàng xác nhận và báo vào <Link href="/tai-khoan">trang cá nhân</Link> của bạn. Phần còn lại thanh toán khi nhận hàng.</p>}
    </div>
  )
}
