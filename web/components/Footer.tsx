import Link from 'next/link'
import { TourButton } from './Tour'
import { Icon, LogoFull } from './Icon'
import { deemoji, rich } from '@/lib/icons'
import type { Seller } from '@/lib/seller'
import { FooterContact } from './Seller'

export default function Footer({ siteName, footerHtml, shopOn, desc, categories = [], seller, ctvOn }: { siteName: string; footerHtml: string; shopOn: boolean; desc: string; categories?: { slug: string; name: string }[]; seller?: Seller; ctvOn?: boolean }) {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="logo" href="/" aria-label={siteName}><LogoFull /></Link>
            <p>{desc}</p>
          </div>
          <div>
            <h3>Firmware</h3>
            <ul>
              <li><Link href="/firmware">Tất cả firmware</Link></li>
              <li><Link href="/huong-dan/nap-firmware">Hướng dẫn nạp</Link></li>
              <li><Link href="/tim-kiem">Tìm firmware / sản phẩm</Link></li>
              <li><Link href="/huong-dan/waze-hud">HUD dẫn đường Waze</Link></li>
            </ul>
          </div>
          {shopOn && (
            <div>
              <h3>Cửa hàng</h3>
              <ul>
                {categories.slice(0, 6).map((c) => <li key={c.slug}><Link prefetch={false} href={`/cua-hang?c=${c.slug}`}>{deemoji(c.name)}</Link></li>)}
                <li><Link href="/cua-hang">Tất cả sản phẩm</Link></li>
                <li><Link href="/gio-hang">Giỏ hàng</Link></li>
                <li><Link href="/tra-cuu-don-hang">Tra cứu đơn hàng</Link></li>
              </ul>
            </div>
          )}
          <div>
            <h3>Hỗ trợ</h3>
            <ul>
              <li><Link href="/gioi-thieu">Giới thiệu</Link></li>
              <li><TourButton className="tour-foot">Chỉ đường cho người mới</TourButton></li>
              <li><Link href="/tai-khoan">Tài khoản &amp; thiết bị</Link></li>
              {ctvOn && <li><Link href="/cong-tac-vien">Cộng tác viên bán hàng</Link></li>}
              <li><Link href="/#hoi-dap">Câu hỏi thường gặp</Link></li>
              <li><Link href="/#video">Video hướng dẫn</Link></li>
              {seller?.community && <li><a href={seller.community} target="_blank" rel="noopener" data-ev="community" data-ev-l="footer">{seller.communityName || 'Cộng đồng Maker Việt Nam'} <Icon name="external" /></a></li>}
              <li><a href="https://hocde.vn" target="_blank" rel="noopener">hocde.vn <Icon name="external" /></a></li>
            </ul>
          </div>
          {seller && <FooterContact x={seller} />}
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} {siteName}</span>
          <span dangerouslySetInnerHTML={{ __html: rich(footerHtml) }} />
        </div>
      </div>
    </footer>
  )
}
