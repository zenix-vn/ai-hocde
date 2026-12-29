import { rich } from '@/lib/icons'
import { toHtml } from '@/lib/rte'

/** Hiện nội dung soạn thảo. Luôn là <div> vì bên trong có thể có đoạn văn, danh sách. */
export function RichText({ html, className }: { html: unknown; className?: string }) {
  const h = toHtml(html)
  if (!h) return null
  return <div className={className ? `rte-view ${className}` : 'rte-view'} dangerouslySetInnerHTML={{ __html: rich(h) }} />
}
