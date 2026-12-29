'use client'

import type { ReactNode } from 'react'
import type { Row } from '@/lib/api'
import { track } from '@/lib/ga'
import { isAff, shopeeUrl } from '@/lib/shopee'
import { Icon } from './Icon'

/**
 * Nút mở Shopee ở tab mới (trên điện thoại mở thẳng ứng dụng Shopee) và ghi một lượt bấm.
 * Link thẳng, không chuyển hướng qua site để không làm hỏng việc mở ứng dụng / ghi nhận hoa hồng.
 */
export function ShopeeButton({ p, main, className, label = 'Mua trên Shopee' }: { p: Row; main?: boolean; className?: string; label?: ReactNode }) {
  const url = shopeeUrl(p)
  if (!url) return null
  return (
    <a className={className ?? `btn btn-block btn-shopee${main ? ' main' : ''}`} href={url} target="_blank"
      rel={isAff(p) ? 'sponsored nofollow noopener' : 'nofollow noopener'}
      onClick={() => track('shopee_click', { item_id: String(p.id), item_name: String(p.name), affiliate: isAff(p) })}>
      <Icon name="external" /> {label}
    </a>
  )
}

/** Ô Shopee nhỏ ở thanh mua dưới đáy (điện thoại), cạnh ô “Tư vấn”. */
export const ShopeeBarButton = ({ p }: { p: Row }) => <ShopeeButton p={p} className="mbuy-talk mbuy-shopee" label={<span>Shopee</span>} />
