'use client'

import { useEffect } from 'react'
import { track } from '@/lib/ga'

/** Gửi một sự kiện GA4 khi trang hiện ra (VD view_item ở trang sản phẩm). */
export default function TrackView({ event, params }: { event: string; params: Record<string, unknown> }) {
  const key = JSON.stringify(params)
  useEffect(() => { track(event, JSON.parse(key)) }, [event, key])
  return null
}
