export const SITE_URL = 'https://ai.hocde.vn'

/** Dữ liệu có cấu trúc (schema.org) cho Google. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />
}

/** BreadcrumbList từ đường dẫn phân cấp; mục cuối (trang hiện tại) không cần URL. */
export function breadcrumbLd(items: { label: string; href?: string }[]) {
  return {
    '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({
      '@type': 'ListItem', position: i + 1, name: it.label, item: it.href ? new URL(it.href, SITE_URL).href : undefined,
    })),
  }
}
