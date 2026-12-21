import Link from 'next/link'
import { Fragment } from 'react'
import { abs } from '@/lib/seller'

/** Đường dẫn phân cấp: mục có href là liên kết, mục cuối là trang hiện tại.
 *  Kèm schema BreadcrumbList cho Google; trang client (giỏ hàng, thanh toán…) truyền ld={false}. */
export default function Crumb({ items, ld = true }: { items: { label: string; href?: string }[]; ld?: boolean }) {
  const data = ld && items.length > 1 ? {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.label, item: it.href ? abs(it.href) : undefined })),
  } : null
  return (
    <nav className="crumb" aria-label="Đường dẫn">
      {data && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />}
      {items.map((it, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="sep" aria-hidden="true" />}
          {it.href ? <Link href={it.href}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
        </Fragment>
      ))}
    </nav>
  )
}
