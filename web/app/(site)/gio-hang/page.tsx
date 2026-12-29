'use client'

import Link from 'next/link'
import { usePriced } from '@/components/usePriced'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { SellerMini } from '@/components/Seller'
import { useSeller } from '@/components/SellerContext'
import CartCross from '@/components/CartCross'
import { CouponBox, DiscountRow, GiftRow } from '@/components/Coupon'
import { lineKey } from '@/components/Cart'
import { formatVnd, preorderWhen, priceLabel } from '@/lib/text'
import { resolveIcon } from '@/lib/icons'
import { thumbOf } from '@/lib/img'

export default function CartPage() {
  const { cart, data, err } = usePriced()
  const seller = useSeller()
  if (!cart.ready || (!data && !err)) return <main id="main"><div className="page-head"><div className="wrap"><h1>Giỏ <span>hàng</span></h1><p className="muted">Đang tải…</p></div></div></main>
  const lines = data?.lines ?? []
  const blocked = lines.some((l) => l.problem)
  return (
    <main id="main">
      <div className="page-head"><div className="wrap">
        <Crumb ld={false} items={[{ label: 'Trang chủ', href: '/' }, { label: 'Giỏ hàng' }]} />
        <h1>Giỏ <span>hàng</span></h1>
      </div></div>
      <section className="tight"><div className="wrap">
        {err && <div className="callout warn" role="alert">{err}</div>}
        {lines.length === 0 ? (
          <div className="card empty cart-empty"><span className="cart-empty-ico m-only"><Icon name="cart" /></span>Giỏ hàng đang trống. <Link href="/cua-hang">Vào cửa hàng</Link></div>
        ) : (
          <div className="cart-grid">
            <div className="card">
              {lines.map((l) => (
                <div key={lineKey(l.id, l.v)} className="cart-line">
                  <div className="cl-img">{l.image
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={thumbOf(l.image)} alt={l.name ?? ""} /> : <Icon name={resolveIcon(l.icon) || 'box'} />}</div>
                  <div className="cl-main">
                    <Link href={`/san-pham/${l.slug}`}><b>{l.name}</b></Link>
                    {l.variant && <div className="cl-var">Phân loại: {l.variant}</div>}
                    <div className="muted">{priceLabel(l.price)}{l.digital && ' · sản phẩm số'}</div>
                    {(l.preorder || !!l.deposit) && <div className="cl-pre">{l.preorder && <span className="badge-pre">Đặt trước</span>}{!!l.deposit && <span className="muted small">Cọc {formatVnd(l.deposit)}/sp</span>}{l.preorder && <span className="muted small">Chưa có sẵn để giao ngay. {preorderWhen(l.preorder_note)}</span>}</div>}
                    {l.problem && <div className="err">{l.problem}</div>}
                  </div>
                  {l.digital ? <div className="muted small" style={{ minWidth: 70 }}>1 bản</div> : <div className="qty" role="group" aria-label="Số lượng">
                    <button type="button" onClick={() => cart.setQty(l.id, l.qty - 1, l.v)} aria-label="Giảm"><Icon name="minus" /></button>
                    <input readOnly value={l.qty} aria-label="Số lượng" />
                    <button type="button" onClick={() => cart.setQty(l.id, l.qty + 1, l.v)} aria-label="Tăng" disabled={l.available !== undefined && l.qty >= l.available}><Icon name="plus" /></button>
                  </div>}
                  <div className="cl-total">{priceLabel(l.line_total)}</div>
                  <button type="button" className="linkbtn danger" onClick={() => cart.remove(l.id, l.v)} aria-label={`Xoá ${l.name}${l.variant ? ` (${l.variant})` : ''}`}><Icon name="trash" /></button>
                </div>
              ))}
            </div>
            <aside className="card sum-box">
              <h3>Tạm tính</h3>
              <div className="row"><span>Hàng hoá</span><b>{formatVnd(data!.subtotal)}</b></div>
              {!data!.all_digital && <div className="row"><span>Vận chuyển</span><b>{data!.shipping_fee ? formatVnd(data!.shipping_fee) : 'Miễn phí'}</b></div>}
              {!data!.all_digital && data!.shipping_fee > 0 && data!.free_ship_over > 0 && (
                <p className="muted small">Mua thêm {formatVnd(data!.free_ship_over - data!.subtotal)} để được miễn phí vận chuyển.</p>
              )}
              <DiscountRow data={data!} />
              <GiftRow data={data!} />
              <div className="row total"><span>Tổng cộng</span><b>{formatVnd(data!.total)}</b></div>
              {!!data!.deposit && <div className="row dep small"><span>Cần đặt cọc trước (nếu trả khi nhận hàng)</span><b>{formatVnd(data!.deposit)}</b></div>}
              <CouponBox data={data!} />
              {blocked
                ? <button className="btn btn-primary btn-block" disabled>Điều chỉnh số lượng để tiếp tục</button>
                : <Link className="btn btn-primary btn-block btn-lg" href="/thanh-toan">{data!.total === 0 && data!.all_digital ? 'Nhận firmware miễn phí' : 'Tiến hành đặt hàng'}</Link>}
              <SellerMini x={seller} digital={data!.all_digital} />
            </aside>
            {/* điện thoại: tổng tiền + nút đặt hàng luôn ở đáy màn hình */}
            <div className="mcheckout" role="region" aria-label="Đặt hàng">
              <div className="mco-sum"><small>Tổng cộng</small><b>{formatVnd(data!.total)}</b>
                {!data!.all_digital && <small className="mco-ship">{data!.shipping_fee ? `Gồm phí giao ${formatVnd(data!.shipping_fee)}` : 'Miễn phí giao hàng'}</small>}</div>
              {blocked
                ? <button className="btn btn-primary" disabled>Điều chỉnh giỏ</button>
                : <Link className="btn btn-primary" href="/thanh-toan">{data!.total === 0 && data!.all_digital ? 'Nhận miễn phí' : `Đặt hàng (${cart.count})`}</Link>}
            </div>
          </div>
        )}
        {lines.length > 0 && <CartCross ids={lines.map((l) => l.id)} />}
      </div></section>
    </main>
  )
}
