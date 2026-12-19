import { ICONS, resolveIcon } from '@/lib/icons'

/** Icon SVG cùng bộ (xem lib/icons.ts). `name` là tên icon, hoặc emoji cũ do admin nhập (tự đổi sang icon tương ứng). */
export function Icon({ name, size, className, label }: { name: string; size?: number; className?: string; label?: string }) {
  const n = ICONS[name] ? name : resolveIcon(name)
  if (!n) return null
  const sz = size ? { width: size, height: size } : {}
  return (
    <svg className={`i${className ? ` ${className}` : ''}`} viewBox="0 0 24 24" {...sz} fill="none" stroke="currentColor" strokeWidth={1.75}
      strokeLinecap="round" strokeLinejoin="round" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false"
      dangerouslySetInnerHTML={{ __html: ICONS[n] }} />
  )
}

/** Dấu hiệu thương hiệu: robot-chip (thân bo tròn, ăng-ten, hai mắt, chân mạch hai bên). Màu lấy từ biến CSS của giao diện. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id="lg" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="var(--brand-a)" /><stop offset="1" stopColor="var(--brand-b)" />
        </linearGradient>
      </defs>
      <rect x="6" y="11" width="28" height="23" rx="8" fill="url(#lg)" />
      <path d="M20 11V6.5" stroke="url(#lg)" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="20" cy="5" r="2.6" fill="url(#lg)" />
      <path d="M2.5 20v6M37.5 20v6" stroke="url(#lg)" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="11.5" y="17" width="17" height="11" rx="4.5" fill="var(--logo-face)" />
      <circle cx="16.5" cy="22.5" r="2" fill="url(#lg)" /><circle cx="23.5" cy="22.5" r="2" fill="url(#lg)" />
    </svg>
  )
}
