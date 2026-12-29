import './site.css'
import Link from 'next/link'
import { Icon, LogoMark, LogoText } from '@/components/Icon'

export const metadata = { title: 'Không tìm thấy trang' }

export default function NotFound() {
  return (
    <div className="site">
      <header className="topbar"><div className="wrap nav"><Link className="logo" href="/" aria-label="AI Học Dễ — trang chủ"><LogoMark /><LogoText /></Link></div></header>
      <main id="main">
        <div className="page-head"><div className="wrap">
          <h1>Không tìm thấy <span>trang</span></h1>
          <p className="lead">Đường dẫn này không tồn tại hoặc đã được chuyển.</p>
          <div className="cta" style={{ marginTop: 24 }}>
            <Link className="btn btn-primary" href="/firmware"><Icon name="chip" /> Xem firmware theo mạch</Link>
            <Link className="btn btn-ghost" href="/"><Icon name="home" /> Về trang chủ</Link>
          </div>
        </div></div>
      </main>
    </div>
  )
}
