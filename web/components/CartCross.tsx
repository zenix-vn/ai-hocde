'use client'

import { useEffect, useState } from 'react'
import { CrossPanel, FirmwareList, type Group } from './Cross'
import type { Row } from '@/lib/api'

/** Gợi ý trong giỏ: "Hoàn thiện bộ của bạn" (vỏ, linh kiện, mạch còn thiếu) + firmware dùng được cho mạch trong giỏ. */
export default function CartCross({ ids }: { ids: number[] }) {
  const key = [...ids].sort((a, b) => a - b).join(',')
  const [d, setD] = useState<{ groups: Group[]; firmwares: Row[] } | null>(null)
  useEffect(() => {
    if (!key) { setD(null); return }
    let live = true
    fetch(`/xhr/goi-y?ids=${key}`).then((r) => r.json()).then((x) => live && setD(x)).catch(() => {})
    return () => { live = false }
  }, [key])
  if (!d || (!d.groups.length && !d.firmwares.length)) return null
  return (
    <div className="cart-cross">
      <CrossPanel title="Hoàn thiện bộ của bạn" lead="Các món thường được mua cùng sản phẩm trong giỏ" groups={d.groups} />
      {d.firmwares.length > 0 && (
        <div className="card">
          <FirmwareList compact fws={d.firmwares} title="Firmware dùng được cho mạch trong giỏ" />
          <p className="muted small" style={{ margin: '8px 0 0' }}>Nhận hàng xong, cắm mạch vào máy tính hoặc điện thoại (Android, iPhone cổng USB-C) và nạp ngay bằng Chrome, không cần cài phần mềm.</p>
        </div>
      )}
    </div>
  )
}
