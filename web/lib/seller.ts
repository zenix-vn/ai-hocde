// Thông tin người bán + chính sách (từ Cài đặt → Người bán). Dùng được cả server lẫn client.

export const BASE = 'https://ai.hocde.vn'

export interface Seller {
  name: string
  phone: string
  tel: string // dạng gọi được: 0888333358
  zalo: string // link https://zalo.me/…
  facebook: string
  community: string // nhóm cộng đồng Facebook
  communityName: string
  messenger: string
  email: string
  address: string
  hours: string
  warrantyMonths: number
  returnDays: number
  policyUrl: string
  shipFee: number
  freeOver: number
}

export function sellerOf(s: Record<string, string | undefined> | undefined | null): Seller {
  const g = (k: string) => String(s?.[k] ?? '').trim()
  const phone = g('seller_phone')
  const tel = phone.replace(/[^\d+]/g, '')
  let zalo = g('seller_zalo')
  if (zalo && !/^https?:\/\//.test(zalo)) zalo = `https://zalo.me/${zalo.replace(/\D/g, '')}`
  const safe = (u: string) => (/^https:\/\//.test(u) ? u : '')
  const policy = g('seller_policy_url')
  return {
    name: g('seller_name'), phone, tel, zalo: safe(zalo), facebook: safe(g('seller_facebook')), community: safe(g('seller_community')), communityName: g('seller_community_name'),
    messenger: safe(g('chat_human_url')), email: g('seller_email'), address: g('seller_address'), hours: g('seller_hours'),
    warrantyMonths: Math.max(0, Number(g('seller_warranty_months')) || 0), returnDays: Math.max(0, Number(g('seller_return_days')) || 0),
    policyUrl: /^\/[^/]/.test(policy) || /^https:\/\//.test(policy) ? policy : '',
    shipFee: Number(g('shop_ship_fee')) || 0, freeOver: Number(g('shop_free_ship_over')) || 0,
  }
}

export const hasSeller = (x: Seller) => !!(x.name || x.phone || x.zalo || x.address)

/** URL tuyệt đối cho ảnh/đường dẫn trong JSON-LD. */
export const abs = (u: string) => (!u ? '' : /^https?:\/\//.test(u) ? u : `${BASE}${u.startsWith('/') ? '' : '/'}${u}`)

/** Số điện thoại quốc tế cho schema: 0888333358 → +84888333358. */
export const intlTel = (tel: string) => (tel.startsWith('0') ? `+84${tel.slice(1)}` : tel)

/** JSON-LD cho người bán: Organization dùng trong Offer.seller và schema của site. */
export function sellerLd(x: Seller) {
  if (!hasSeller(x)) return undefined
  return {
    '@type': 'Organization', name: x.name || 'AI Học Dễ',
    telephone: x.tel ? intlTel(x.tel) : undefined, email: x.email || undefined,
    address: x.address ? { '@type': 'PostalAddress', streetAddress: x.address, addressCountry: 'VN' } : undefined,
    sameAs: [x.facebook].filter(Boolean),
  }
}

/** Liên hệ cho Organization của site (giữ tên site, thêm hotline/địa chỉ/mạng xã hội). */
export function orgContact(x: Seller) {
  if (!hasSeller(x)) return {}
  return {
    contactPoint: x.tel ? [{ '@type': 'ContactPoint', telephone: intlTel(x.tel), contactType: 'customer service', areaServed: 'VN', availableLanguage: 'vi' }] : undefined,
    address: x.address ? { '@type': 'PostalAddress', streetAddress: x.address, addressCountry: 'VN' } : undefined,
    email: x.email || undefined,
    sameAs: [x.facebook].filter(Boolean),
  }
}

/** Chính sách đổi trả cho Offer (Google Merchant). */
export function returnPolicyLd(x: Seller) {
  if (!x.returnDays) return undefined
  return {
    '@type': 'MerchantReturnPolicy', applicableCountry: 'VN',
    returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: x.returnDays,
    returnMethod: 'https://schema.org/ReturnByMail', merchantReturnLink: x.policyUrl ? abs(x.policyUrl) : undefined,
  }
}

/** Tiêu đề trang gọn (≤ ~60 ký tự kể cả đuôi " — AI Học Dễ"): thêm phần phụ khi còn chỗ; tiêu đề quá dài thì bỏ đuôi tên site. */
export function seoTitle(main: string, extra = ''): string | { absolute: string } {
  const BRAND = 13 // " — AI Học Dễ"
  const m = main.trim()
  if (extra && m.length + extra.length + BRAND <= 62) return `${m}${extra}`
  if (m.length + BRAND <= 66) return m
  return { absolute: m }
}
