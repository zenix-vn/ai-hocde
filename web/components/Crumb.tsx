import Link from 'next/link'
import { Fragment } from 'react'
import { breadcrumbLd, JsonLd } from './JsonLd'

/** Đường dẫn phân cấp: mục có href là liên kết, mục cuối là trang hiện tại. */
export default function Crumb({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav className="crumb" aria-label="Đường dẫn">
      <JsonLd data={breadcrumbLd(items)} />
      {items.map((it, i) => (
        <Fragment key={i}>
          {i > 0 && <span className="sep" aria-hidden="true" />}
          {it.href ? <Link href={it.href}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}
        </Fragment>
      ))}
    </nav>
  )
}
