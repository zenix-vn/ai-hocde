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

/** Biểu tượng thương hiệu (robot + bánh răng, nền trong suốt, dùng được cả giao diện sáng và tối). `size` là chiều cao; ảnh gốc 197×160. */
export function LogoMark({ size = 44 }: { size?: number }) {
  return <img className="logo-mark" src="/logo-mark.webp" width={Math.round(size * 197 / 160)} height={size} alt="" decoding="async" />
}
