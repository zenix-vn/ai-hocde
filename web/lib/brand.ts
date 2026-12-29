import type { Seller } from './seller'
import { abs, orgContact } from './seller'

// Danh tính của site cho JSON-LD: một tên, một câu mô tả, một @id dùng lại ở mọi trang.
export const BRAND = 'AI Học Dễ'
export const ORG_ID = 'https://ai.hocde.vn/#org'
export const SITE_ID = 'https://ai.hocde.vn/#website'
export const ABOUT_URL = '/gioi-thieu'
type S = Record<string, string | undefined> | undefined | null

export const siteDesc = (s: S) => s?.site_desc?.trim() || 'Website tiếng Việt hướng dẫn người mới tự làm thiết bị STEM, IoT và AI bằng mạch ESP32.'

/** Tham chiếu tới Organization khai báo ở layout; kèm name/url để đọc riêng vẫn hiểu. */
export const orgRef = { '@type': 'Organization', '@id': ORG_ID, name: BRAND, url: 'https://ai.hocde.vn/', logo: 'https://ai.hocde.vn/logo.png' }

/** Người chịu trách nhiệm nội dung: tên điền ở Cài đặt → Trang Giới thiệu; trống thì là AI Học Dễ. */
export function authorOf(s: S) {
  const name = s?.about_person?.trim() ?? ''
  return { name: name || BRAND, ld: name ? { '@type': 'Person', name, url: abs(ABOUT_URL) } : orgRef }
}

export function siteLd(s: S, seller: Seller, search: boolean) {
  const { contactPoint, address, email } = orgContact(seller) as Record<string, unknown> // bỏ sameAs: trang Facebook của shop thuộc về người bán
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { ...orgRef, description: siteDesc(s), contactPoint, address, email, sameAs: seller.community ? [seller.community] : undefined,
        parentOrganization: { '@type': 'Organization', name: 'hocde.vn', url: 'https://hocde.vn' } },
      { '@type': 'WebSite', '@id': SITE_ID, name: BRAND, url: 'https://ai.hocde.vn/', inLanguage: 'vi', description: siteDesc(s), publisher: { '@id': ORG_ID },
        potentialAction: search ? { '@type': 'SearchAction', target: 'https://ai.hocde.vn/tim-kiem?q={q}', 'query-input': 'required name=q' } : undefined },
    ],
  }
}

/** "2026-12-26T01:30:31+07:00" → "26/12/2026" */
export const viDate = (v: unknown) => {
  const d = String(v ?? '').slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d.split('-').reverse().join('/') : ''
}
