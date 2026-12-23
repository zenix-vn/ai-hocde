'use client'

import { useState } from 'react'
import { formatVnd } from '@/lib/text'

/* Biểu đồ cột theo ngày (một chỉ số một lúc, chọn bằng nút) — dùng ở Tổng quan và Thống kê hành vi. */

export interface Day { day: string; visitors: number; pageviews: number; signups: number; orders: number; revenue: number }

export const METRICS: { k: keyof Day; label: string; money?: boolean }[] = [
  { k: 'visitors', label: 'Khách truy cập' }, { k: 'pageviews', label: 'Lượt xem trang' },
  { k: 'signups', label: 'Đăng ký mới' }, { k: 'orders', label: 'Đơn hàng' }, { k: 'revenue', label: 'Doanh thu', money: true },
]

const n = (v: unknown) => Number(v) || 0
const fmt = (v: number) => v.toLocaleString('vi-VN')

export function Chart({ daily, metric }: { daily: Day[]; metric: (typeof METRICS)[number] }) {
  const [hover, setHover] = useState<number | null>(null)
  const vals = daily.map((d) => n(d[metric.k]))
  const max = Math.max(1, ...vals)
  const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); const m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p })()
  const W = 1000, H = 220, padL = 46, padB = 26, padT = 10
  const iw = W - padL - 8, ih = H - padB - padT
  const bw = iw / daily.length
  const gap = Math.min(2, bw * 0.25)
  const label = (v: number) => (metric.money ? (v >= 1e6 ? `${(v / 1e6).toFixed(v >= 1e7 ? 0 : 1)}tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(v)) : fmt(v))
  const every = Math.ceil(daily.length / 8)
  const h = hover != null ? daily[hover] : null
  return (
    <div className="in-chart" onMouseLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${metric.label} theo ngày`} preserveAspectRatio="none">
        {[0, 0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={W - 8} y1={padT + ih * (1 - f)} y2={padT + ih * (1 - f)} className="grid" />
            <text x={padL - 8} y={padT + ih * (1 - f) + 4} className="ax" textAnchor="end">{label(nice * f)}</text>
          </g>
        ))}
        {daily.map((d, i) => {
          const v = vals[i]
          const bh = Math.max(v > 0 ? 2 : 0, (v / nice) * ih)
          const x = padL + i * bw + gap / 2
          return (
            <g key={d.day} onMouseEnter={() => setHover(i)}>
              <rect x={padL + i * bw} y={padT} width={bw} height={ih} fill="transparent" />
              <rect x={x} y={padT + ih - bh} width={Math.max(1, bw - gap)} height={bh} rx={Math.min(4, (bw - gap) / 2)} className={`bar${hover === i ? ' on' : ''}`} />
              {i % every === 0 && <text x={padL + i * bw + bw / 2} y={H - 8} className="ax" textAnchor="middle">{d.day.slice(8, 10)}/{d.day.slice(5, 7)}</text>}
            </g>
          )
        })}
      </svg>
      {h && hover != null && (
        <div className="in-tip" style={{ left: `${((padL + hover * bw + bw / 2) / W) * 100}%` }}>
          <b>{h.day.split('-').reverse().join('/')}</b>
          <span>Khách: {fmt(h.visitors)} · Lượt xem: {fmt(h.pageviews)}</span>
          <span>Đăng ký: {fmt(h.signups)} · Đơn: {fmt(h.orders)}{h.revenue ? ` · ${formatVnd(h.revenue)}` : ''}</span>
        </div>
      )}
    </div>
  )
}
