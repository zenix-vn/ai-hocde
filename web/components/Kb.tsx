import { plainText } from '@/lib/rte'
import Link from 'next/link'
import type { Row } from '@/lib/api'
import { resolveIcon } from '@/lib/icons'
import { formatVnd } from '@/lib/text'
import { Icon } from './Icon'

// Thành phần dùng chung cho kênh kiến thức (/kien-thuc), thư viện linh kiện (/linh-kien), tự build (/tu-build).
// Không dùng hook — dùng được cả ở server component lẫn client component.

export const CAT_ICON: Record<string, string> = {
  'mach-esp32': 'chip', 'man-hinh': 'display', 'cam-bien': 'cloud', 'am-thanh': 'speaker',
  'nguon-pin': 'bolt', 'linh-kien': 'cube', 'ky-nang': 'layers', 'du-an': 'sparkle',
}
export const KIND_ICON: Record<string, string> = {
  mach: 'board', 'man-hinh': 'display', 'cam-bien': 'cloud', 'am-thanh': 'speaker',
  nguon: 'bolt', 'den-led': 'sparkle', 'dong-co': 'refresh', 'phu-kien': 'usb',
}
export const GOAL_ICON: Record<string, string> = {
  'tro-ly-ai': 'mic', 'dong-ho': 'clock', 'dan-duong': 'navigate', 'den-led': 'sparkle',
  'nha-thong-minh': 'home', robot: 'robot', 'hoc-lap-trinh': 'terminal',
}
export const LEVEL_SHORT: Record<string, string> = { de: 'Dễ', vua: 'Vừa', kho: 'Khó' }

const ico = (v: unknown, fb: string) => resolveIcon(String(v ?? '')) || fb

/** Thanh chuyển giữa các khu: bài viết · linh kiện · tự build · học lập trình (chỉ hiện khi đã có bài đang bật). */
export function KbNav({ on, lessons = 0 }: { on: 'kien-thuc' | 'linh-kien' | 'tu-build' | 'hoc-lap-trinh'; lessons?: number }) {
  const tabs = [
    { k: 'kien-thuc', href: '/kien-thuc', icon: 'book', label: 'Bài kiến thức', short: 'Kiến thức' },
    { k: 'linh-kien', href: '/linh-kien', icon: 'chip', label: 'Thư viện linh kiện', short: 'Linh kiện' },
    { k: 'tu-build', href: '/tu-build', icon: 'cube', label: 'Tự build', short: 'Tự build' },
    ...(lessons > 0 ? [{ k: 'hoc-lap-trinh', href: '/hoc-lap-trinh', icon: 'terminal', label: 'Học lập trình', short: 'Lập trình' }] : []),
  ]
  return (
    <nav className="kb-nav" aria-label="Kiến thức">
      {tabs.map((t) => (
        <Link key={t.k} href={t.href} className={on === t.k ? 'on' : ''} aria-current={on === t.k ? 'page' : undefined}>
          <Icon name={t.icon} /> <span className="l">{t.label}</span><span className="s">{t.short}</span>
        </Link>
      ))}
    </nav>
  )
}

/** Dải báo "bản xem trước" khi admin mở nội dung đang ẩn. */
export function PreviewBar({ hidden }: { hidden: boolean }) {
  if (!hidden) return null
  return (
    <div className="kb-preview" role="status">
      <div className="wrap"><Icon name="lock" /> Bản xem trước — nội dung này đang <b>ẩn</b> với khách. Bật &quot;Hiện&quot; trong trang quản trị để đăng.</div>
    </div>
  )
}

export function ArticleCard({ a }: { a: Row }) {
  return (
    <Link href={`/kien-thuc/${a.slug}`} className="card kb-card">
      <div className="kb-card-top">
        <span className="dd-ico"><Icon name={ico(a.icon, CAT_ICON[a.category] ?? 'book')} /></span>
        <span className="kb-card-cat">{a.category_name}</span>
        {a.featured ? <span className="chip kb-hot">Nên đọc</span> : null}
      </div>
      <h3>{a.title}</h3>
      <p>{plainText(a.summary)}</p>
      <div className="kb-card-foot">
        <span>{a.level_name}</span><span>{a.minutes} phút đọc</span>
        <Icon name="arrow-right" className="go" />
      </div>
    </Link>
  )
}

export function priceHint(p: Row): string {
  const h = Number(p.price_hint ?? 0)
  return h > 0 ? `~${formatVnd(h)}` : ''
}

export function PartCard({ p }: { p: Row }) {
  const hint = priceHint(p)
  return (
    <Link href={`/linh-kien/${p.slug}`} className="card kb-card kb-part">
      <div className="kb-card-top">
        <span className="dd-ico"><Icon name={ico(p.icon, KIND_ICON[p.kind] ?? 'chip')} /></span>
        <span className="kb-card-cat">{p.kind_name}</span>
        {p.in_shop ? <span className="chip kb-shop">Có bán</span> : null}
      </div>
      <h3>{p.name}</h3>
      <p>{plainText(p.summary)}</p>
      <div className="kb-card-foot">
        <span>{hint ? <>{hint} <small>tham khảo</small></> : 'Xem thông số'}</span>
        <Icon name="arrow-right" className="go" />
      </div>
    </Link>
  )
}

export function BuildCard({ b }: { b: Row }) {
  const est = Number(b.est_total ?? 0)
  return (
    <Link href={`/tu-build/${b.slug}`} className="card kb-card kb-build">
      <div className="kb-card-top">
        <span className="dd-ico"><Icon name={ico(b.icon, GOAL_ICON[b.goal] ?? 'cube')} /></span>
        <span className="kb-card-cat">{b.goal_name}</span>
        {b.has_firmware ? <span className="chip kb-shop">Có firmware sẵn</span> : null}
      </div>
      <h3>{b.title}</h3>
      <p>{plainText(b.summary)}</p>
      <div className="kb-facts">
        <span className={`lv lv-${b.level}`}>{LEVEL_SHORT[b.level] ?? b.level}</span>
        <span>{Number(b.solder) ? 'Cần hàn' : 'Không cần hàn'}</span>
        <span>~{b.minutes} phút</span>
        {est > 0 && !Number(b.unknown) && <span>~{formatVnd(est)}</span>}
      </div>
    </Link>
  )
}

/** Ô "Nhãn | Giá trị" mỗi dòng → bảng. */
export function rowsOf(text: unknown): string[][] {
  return String(text ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => l.split('|').map((c) => c.trim()))
}
