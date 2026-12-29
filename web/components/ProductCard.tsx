import { plainText } from '@/lib/rte'
import Link from 'next/link'
import type { Row } from '@/lib/api'
import { formatVnd, priceLabel } from '@/lib/text'
import { AddToCart } from './Cart'
import { ShopeeButton } from './Shopee'
import { isAff } from '@/lib/shopee'
import { Icon } from './Icon'
import { resolveIcon } from '@/lib/icons'
import { thumbOf } from '@/lib/img'

/** Ảnh sản phẩm; chưa có ảnh thì vẽ ô màu theo danh mục + icon trên nền chấm kiểu bo mạch. */
export function ProductImage({ p, size, framed = !size }: { p: Row; size?: 'lg'; framed?: boolean }) {
  const card = framed && p.card_image // ảnh có khung thương hiệu (Quản trị → Branding Studio), luôn vuông
  const src = String(card || p.image)
  return p.image
    // eslint-disable-next-line @next/next/no-img-element
    ? <img className={`pimg${size ? ' lg' : ''}${card ? ' framed' : ''}`} src={size ? src : thumbOf(src)} alt={p.name}
      loading={size ? 'eager' : 'lazy'} fetchPriority={size ? 'high' : undefined} decoding="async" />
    : (
      <div className={`pimg ph tone-${Number(p.category_id ?? 0) % 4}${size ? ' lg' : ''}`} aria-hidden="true">
        <span className="ph-ico"><Icon name={resolveIcon(p.icon) || 'box'} /></span>
        {p.sku && <span className="ph-sku">{p.sku}</span>}
      </div>
    )
}

export function Price({ p }: { p: Row }) {
  if (isAff(p)) return (
    <div className="price">
      <b>{p.price > 0 ? formatVnd(p.price) : 'Giá trên Shopee'}</b>
      {p.price > 0 && <small className="from">giá tham khảo</small>}
    </div>
  )
  const from = Number(p.variant_count) > 0 && Number(p.price_max) > Number(p.price)
  return (
    <div className={`price${p.price <= 0 ? ' free' : ''}`}>
      <b>{from && <small className="from">Từ </small>}{priceLabel(p.price)}</b>
      {p.compare_price > p.price && <s>{formatVnd(p.compare_price)}</s>}
      {p.compare_price > p.price && p.price > 0 && <span className="price-off">-{Math.round((1 - p.price / p.compare_price) * 100)}%</span>}
    </div>
  )
}

export default function ProductCard({ p }: { p: Row }) {
  const digital = p.firmware_id > 0
  const aff = isAff(p)
  const off = !aff && p.compare_price > p.price && p.price > 0 ? Math.round((1 - p.price / p.compare_price) * 100) : 0
  const href = `/san-pham/${p.slug}`
  return (
    <article className="card pcard">
      <Link href={href} className="pcard-media" tabIndex={-1} aria-hidden="true">
        <ProductImage p={p} />
        <span className="pcard-badges">
          {off > 0 && <span className="badge-off">-{off}%</span>}
          {!aff && p.price <= 0 && <span className="badge-free">Miễn phí</span>}
          {aff && <span className="badge-shopee">Shopee</span>}
          {Number(p.preorder) === 1 && !digital && !aff && <span className="badge-pre">Đặt trước</span>}
        </span>
        {!p.in_stock && <span className="badge-out">Hết hàng</span>}
        {digital && <span className="badge-fw"><Icon name="download" /> Firmware số</span>}
      </Link>
      <div className="pcard-body">
        {p.category_name && <span className="pcard-cat">{p.category_name}</span>}
        <h3><Link href={href} className="pcard-link">{p.name}</Link></h3>
        {p.summary && <p>{plainText(p.summary)}</p>}
        <div className="pcard-foot">
          <Price p={p} />
          <span className={`stock ${p.in_stock ? 'ok' : 'out'}`}>
            {aff ? 'Bán trên Shopee' : !p.in_stock ? 'Tạm hết' : digital ? 'Tải ngay' : Number(p.preorder) === 1 ? (Number(p.deposit) > 0 ? `Cọc ${formatVnd(Number(p.deposit))}` : 'Đặt trước') : 'Còn hàng'}
          </span>
        </div>
        {aff
          ? <ShopeeButton p={p} main />
          : <AddToCart id={p.id} disabled={!p.in_stock} digital={digital} free={p.price <= 0} pick={Number(p.variant_count) > 0} href={href} />}
      </div>
    </article>
  )
}
