import Link from 'next/link'
import { Icon, LogoMark } from './Icon'
import { rich } from '@/lib/icons'

export default function Footer({ siteName, footerHtml, shopOn, tagline }: { siteName: string; footerHtml: string; shopOn: boolean; tagline?: string }) {
  return (
    <footer className="site-foot">
      <div className="wrap">
        <div className="foot-grid">
          <div className="foot-brand">
            <Link className="logo" href="/" aria-label={siteName}><LogoMark size={30} /><span>{siteName}</span></Link>
            <p>{tagline || 'Robot AI & firmware ESP32 cho người mới.'}</p>
          </div>
          <div>
            <h3>Firmware</h3>
            <ul>
              <li><Link href="/firmware">Tất cả firmware</Link></li>
              <li><Link href="/huong-dan/nap-firmware">Hướng dẫn nạp</Link></li>
              <li><Link href="/huong-dan/waze-hud">HUD dẫn đường Waze</Link></li>
            </ul>
          </div>
          {shopOn && (
            <div>
              <h3>Cửa hàng</h3>
              <ul>
                <li><Link href="/cua-hang">Kit &amp; linh kiện</Link></li>
                <li><Link href="/gio-hang">Giỏ hàng</Link></li>
                <li><Link href="/tra-cuu-don-hang">Tra cứu đơn hàng</Link></li>
              </ul>
            </div>
          )}
          <div>
            <h3>Hỗ trợ</h3>
            <ul>
              <li><Link href="/tai-khoan">Tài khoản &amp; thiết bị</Link></li>
              <li><Link href="/#hoi-dap">Câu hỏi thường gặp</Link></li>
              <li><Link href="/#video">Video hướng dẫn</Link></li>
              <li><a href="https://hocde.vn" target="_blank" rel="noopener">hocde.vn <Icon name="external" /></a></li>
            </ul>
          </div>
        </div>
        <div className="foot-bottom">
          <span>© {new Date().getFullYear()} {siteName}</span>
          <span dangerouslySetInnerHTML={{ __html: rich(footerHtml) }} />
        </div>
      </div>
    </footer>
  )
}
