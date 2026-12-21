import Link from 'next/link'
import { formatVnd } from '@/lib/text'
import { hasSeller, type Seller } from '@/lib/seller'
import { Icon } from './Icon'

// Khối thông tin người bán / bảo hành / đổi trả. Không dùng hook — dùng ở server component và client component (giỏ hàng).

export function warrantyText(x: Seller) {
  return x.warrantyMonths ? `Bảo hành ${x.warrantyMonths} tháng` : ''
}
export function returnText(x: Seller) {
  return x.returnDays ? `Đổi mới trong ${x.returnDays} ngày nếu lỗi do nhà sản xuất` : ''
}
export function shipText(x: Seller) {
  if (!x.shipFee) return 'Miễn phí giao hàng toàn quốc'
  return `Phí giao ${formatVnd(x.shipFee)}${x.freeOver ? `, miễn phí từ ${formatVnd(x.freeOver)}` : ''}`
}

function PolicyLink({ x, children }: { x: Seller; children: React.ReactNode }) {
  if (!x.policyUrl) return <>{children}</>
  return x.policyUrl.startsWith('/') ? <Link href={x.policyUrl}>{children}</Link> : <a href={x.policyUrl} target="_blank" rel="noopener">{children}</a>
}

/** Nút liên hệ: gọi, Zalo, Messenger. */
export function ContactButtons({ x, small }: { x: Seller; small?: boolean }) {
  const cls = `btn btn-ghost${small ? ' btn-sm' : ''}`
  return (
    <div className="seller-btns">
      {x.tel && <a className={cls} href={`tel:${x.tel}`}><Icon name="phone" /> {x.phone}</a>}
      {x.zalo && <a className={cls} href={x.zalo} target="_blank" rel="noopener"><Icon name="chat" /> Zalo</a>}
      {(x.messenger || x.facebook) && <a className={cls} href={x.messenger || x.facebook} target="_blank" rel="noopener"><Icon name="messenger" /> Messenger</a>}
    </div>
  )
}

/** Thẻ "Mua hàng & hỗ trợ" — trang sản phẩm, giỏ hàng. */
export function SellerBox({ x, digital, title = 'Mua hàng & hỗ trợ' }: { x: Seller; digital?: boolean; title?: string }) {
  if (!hasSeller(x)) return null
  const w = warrantyText(x), r = returnText(x)
  return (
    <section className="card seller-box" aria-label={title}>
      <h2>{title}</h2>
      <ul className="seller-list">
        {!digital && (w || r) && (
          <li><span className="dd-ico"><Icon name="shield" /></span>
            <span><b>{w || 'Đổi trả'}</b>{r && <small>{r}</small>}{x.policyUrl && <small><PolicyLink x={x}>Xem chính sách bảo hành &amp; đổi trả</PolicyLink></small>}</span></li>
        )}
        {!digital && (
          <li><span className="dd-ico"><Icon name="truck" /></span>
            <span><b>Giao toàn quốc · trả tiền khi nhận (COD) hoặc chuyển khoản</b><small>{shipText(x)}</small></span></li>
        )}
        {(x.phone || x.zalo) && (
          <li><span className="dd-ico"><Icon name="phone" /></span>
            <span><b>Hỗ trợ kỹ thuật{x.phone ? `: ${x.phone}` : ''}</b><small>{x.zalo ? 'Gọi hoặc nhắn Zalo' : 'Gọi điện'}{x.hours ? ` · ${x.hours}` : ''}</small></span></li>
        )}
        {(x.name || x.address) && (
          <li><span className="dd-ico"><Icon name="pin" /></span>
            <span><b>Người bán: {x.name || 'AI Học Dễ'}</b>{x.address && <small>{x.address}</small>}{x.email && <small><a href={`mailto:${x.email}`}>{x.email}</a></small>}</span></li>
        )}
      </ul>
      <ContactButtons x={x} small />
    </section>
  )
}

/** Dải ngắn dưới tiêu đề trang cửa hàng. */
export function SellerStrip({ x }: { x: Seller }) {
  if (!hasSeller(x)) return null
  const w = warrantyText(x)
  return (
    <ul className="seller-strip" aria-label="Thông tin người bán">
      {x.name && <li><Icon name="pin" /> Người bán: <b>{x.name}</b>{x.address ? ` · ${x.address.split(',').slice(-2).join(',').trim()}` : ''}</li>}
      {(w || x.returnDays > 0) && <li><Icon name="shield" /> <PolicyLink x={x}>{[w, x.returnDays ? `đổi mới ${x.returnDays} ngày` : ''].filter(Boolean).join(' · ')}</PolicyLink></li>}
      {x.tel && <li><Icon name="phone" /> Hotline / Zalo <a href={`tel:${x.tel}`}><b>{x.phone}</b></a></li>}
      {x.hours && <li><Icon name="clock" /> {x.hours}</li>}
    </ul>
  )
}

/** Cột "Liên hệ" ở chân trang. */
export function FooterContact({ x }: { x: Seller }) {
  if (!hasSeller(x)) return null
  return (
    <div className="foot-contact">
      <h3>Liên hệ</h3>
      <ul>
        {x.name && <li><b>{x.name}</b></li>}
        {x.address && <li><Icon name="pin" /> {x.address}</li>}
        {x.tel && <li><Icon name="phone" /> <a href={`tel:${x.tel}`}>{x.phone}</a>{x.zalo && <> · <a href={x.zalo} target="_blank" rel="noopener">Zalo</a></>}</li>}
        {x.email && <li><Icon name="send" /> <a href={`mailto:${x.email}`}>{x.email}</a></li>}
        {x.facebook && <li><Icon name="messenger" /> <a href={x.facebook} target="_blank" rel="noopener">Facebook</a></li>}
        {x.hours && <li><Icon name="clock" /> {x.hours}</li>}
        {x.policyUrl && <li><Icon name="shield" /> <PolicyLink x={x}>Bảo hành &amp; đổi trả</PolicyLink></li>}
      </ul>
    </div>
  )
}

/** Danh sách ngắn dưới nút đặt hàng (giỏ hàng, thanh toán). */
export function SellerMini({ x, digital }: { x: Seller | null; digital?: boolean }) {
  if (!x || !hasSeller(x)) return null
  const w = warrantyText(x)
  return (
    <ul className="seller-mini" aria-label="Bảo hành và hỗ trợ">
      {!digital && (w || x.returnDays > 0) && <li><Icon name="shield" /> <PolicyLink x={x}>{[w, x.returnDays ? `đổi mới ${x.returnDays} ngày nếu lỗi NSX` : ''].filter(Boolean).join(' · ')}</PolicyLink></li>}
      {x.tel && <li><Icon name="phone" /> Cần tư vấn? <a href={`tel:${x.tel}`}><b>{x.phone}</b></a>{x.zalo && <> · <a href={x.zalo} target="_blank" rel="noopener">Zalo</a></>}</li>}
      {x.hours && <li><Icon name="clock" /> {x.hours}</li>}
      {x.name && <li><Icon name="pin" /> Người bán: {x.name}{x.address ? ` — ${x.address}` : ''}</li>}
    </ul>
  )
}
