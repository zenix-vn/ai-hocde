'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import type { DiscItem, DiscKind } from '@/lib/discover'
import { Icon } from './Icon'

const N = 4
const KEY = 'aihd_disc' // link đã gợi ý, cũ → mới
const CHIPS: { k: DiscKind; label: string }[] = [
  { k: 'huong-dan', label: 'Hướng dẫn' }, { k: 'tu-build', label: 'Tự build' }, { k: 'kien-thuc', label: 'Kiến thức' },
  { k: 'san-pham', label: 'Sản phẩm' }, { k: 'firmware', label: 'Firmware' },
]

function shuffle<T>(a: T[]): T[] {
  const r = [...a]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[r[i], r[j]] = [r[j], r[i]]
  }
  return r
}

/** Mỗi loại một thẻ trước, thiếu thì lấy tiếp theo thứ tự danh sách. */
function mix(list: DiscItem[], kinds: DiscKind[]): DiscItem[] {
  const out: DiscItem[] = []
  for (const k of kinds) {
    const x = list.find((i) => i.k === k)
    if (x && out.length < N) out.push(x)
  }
  for (const x of list) if (out.length < N && !out.includes(x)) out.push(x)
  return out
}

function readSeen(): string[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v : [] } catch { return [] }
}

/** Chọn ngẫu nhiên, ưu tiên mục khách chưa thấy rồi tới mục thấy lâu nhất. */
function pick(pool: DiscItem[], kind: DiscKind | ''): DiscItem[] {
  const seen = readSeen()
  const rank = new Map(seen.map((h, i) => [h, i]))
  const list = shuffle(kind ? pool.filter((x) => x.k === kind) : pool).sort((a, b) => (rank.get(a.href) ?? -1) - (rank.get(b.href) ?? -1))
  // Luôn có một sản phẩm và một bài kiến thức; hai chỗ còn lại chia cho hướng dẫn / tự build / firmware.
  const out = kind ? list.slice(0, N) : shuffle(mix(list, ['san-pham', 'kien-thuc', ...shuffle<DiscKind>(['huong-dan', 'tu-build', 'firmware'])]))
  const now = out.map((x) => x.href)
  try { localStorage.setItem(KEY, JSON.stringify([...seen.filter((h) => !now.includes(h)), ...now].slice(-200))) } catch { /* chế độ riêng tư */ }
  return out
}

/**
 * Dải "Khám phá" đầu trang chủ. HTML từ server có sẵn 4 thẻ (trang tĩnh, dùng được khi không có JS);
 * trình duyệt đổi sang bộ ngẫu nhiên trước khi thẻ hiện ra nên khách không thấy nội dung nhảy.
 */
export default function Discover({ pool }: { pool: DiscItem[] }) {
  const [kind, setKind] = useState<DiscKind | ''>('')
  const [items, setItems] = useState(() => mix(pool, ['san-pham', 'huong-dan', 'kien-thuc', 'tu-build']))
  const [turn, setTurn] = useState(0) // 0 = HTML từ server, chưa trộn
  const chips = useMemo(() => CHIPS.filter((c) => pool.some((x) => x.k === c.k)), [pool])

  const roll = (k: DiscKind | '') => { setKind(k); setItems(pick(pool, k)); setTurn((t) => t + 1) }
  // Chỉ trộn một lần khi vào trang; dữ liệu làm mới nền không được đổi thẻ khách đang đọc.
  useEffect(() => { roll('') }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const enough = pool.filter((x) => !kind || x.k === kind).length > N
  return (
    <section className="disc" aria-label="Khám phá: gợi ý ngẫu nhiên">
      <div className="wrap">
        <div className="disc-head">
          <h2><Icon name="sparkle" /> Khám phá</h2>
          <div className="disc-chips" role="group" aria-label="Lọc gợi ý theo loại">
            <button type="button" aria-pressed={!kind} onClick={() => roll('')}>Tất cả</button>
            {chips.map((c) => <button key={c.k} type="button" aria-pressed={kind === c.k} onClick={() => roll(c.k)}>{c.label}</button>)}
          </div>
          <button type="button" className="disc-roll" disabled={!enough} onClick={() => roll(kind)} aria-label="Gợi ý khác" title="Gợi ý khác">
            <span key={turn} className={turn > 1 ? 'nudge' : undefined}><Icon name="shuffle" /></span><span className="l">Gợi ý khác</span>
          </button>
        </div>
        <ul key={turn} className={`disc-row${turn ? ' on' : ''}`}>
          {/* Chỉ tải trước trang tĩnh (sản phẩm, hướng dẫn), và sau khi đã trộn thẻ. */}
          {items.map((x) => (
            <li key={x.href}>
              <Link href={x.href} prefetch={turn && (x.k === 'san-pham' || x.k === 'huong-dan') ? undefined : false} className={`disc-card k-${x.k}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <span className="disc-pic">{x.img ? <img src={x.img} alt="" width={76} height={76} decoding="async" /> : <Icon name={x.icon} />}</span>
                <span className="disc-txt"><small className="disc-tag">{x.tag}</small><b>{x.title}</b><small className="disc-meta">{x.meta}</small></span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
