'use client'

import { plainText } from '@/lib/rte'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Row } from '@/lib/api'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { matches } from '@/lib/search'
import { dateVN } from '@/lib/text'
import { Icon } from './Icon'
import BoardArt from './BoardArt'

const SUGGEST = ['Đồng hồ', 'Waze', 'Tiếng Anh', 'ESP32-C3', 'Màn 3.5']

const fwShort = (f: Row) => splitLabel(f.name).text.split(/\s+[—–-]\s+/)[0]
const fwHref = (b: Row, f: Row) => `/mach/${b.slug}?fw=${f.slug}`
const boardFields = (b: Row) => [b.name, b.chip, b.display, b.flash, b.summary, b.slug]
const fwFields = (f: Row) => [f.name, f.summary, f.slug, f.version]

/** Tag giá/cách nhận của một firmware. */
export function FwTag({ f }: { f: Row }) {
  if (f.gated) return f.sale_price > 0
    ? <span className="fw-tag paid">{Number(f.sale_price).toLocaleString('vi-VN')} đ</span>
    : <span className="fw-tag free">Miễn phí</span>
  return f.manifest ? <span className="fw-tag web"><Icon name="bolt" /> Nạp trên web</span> : <span className="fw-tag">Tải file</span>
}

/** Danh mục firmware: tìm (không dấu) + lọc theo chip; mỗi mạch là một "sản phẩm", firmware là "biến thể". */
export default function FirmwareFinder({ boards, initialQ = '' }: { boards: Row[]; initialQ?: string }) {
  const router = useRouter()
  const [q, setQ] = useState(initialQ)
  const [chip, setChip] = useState('')
  const input = useRef<HTMLInputElement>(null)

  // Link cũ dạng /firmware/#<firmware> hoặc #<mạch> → trang mạch tương ứng.
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1))
    if (!h) return
    for (const b of boards) {
      if (b.slug === h) return router.replace(`/mach/${b.slug}`)
      const f = b.firmwares.find((x: Row) => x.slug === h)
      if (f) return router.replace(fwHref(b, f))
    }
  }, [boards, router])

  // Phím "/" để tìm nhanh.
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (e.key === '/' && !/input|textarea|select/i.test(t.tagName)) { e.preventDefault(); input.current?.focus() }
    }
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  // Giữ câu tìm trên URL để chia sẻ được.
  useEffect(() => {
    const u = new URL(location.href)
    if (q.trim()) u.searchParams.set('q', q.trim()); else u.searchParams.delete('q')
    history.replaceState(history.state, '', u.pathname + u.search)
  }, [q])

  const chips = useMemo(() => [...new Set(boards.map((b) => b.chip).filter(Boolean))], [boards])
  const query = q.trim()
  const inChip = (b: Row) => !chip || b.chip === chip

  const hits = useMemo(() => !query ? [] : boards.filter(inChip).flatMap((b) =>
    b.firmwares.filter((f: Row) => matches(query, [...fwFields(f), b.name, b.chip, b.display])).map((f: Row) => ({ b, f }))),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [boards, query, chip])
  const shown = boards.filter((b) => inChip(b) && (!query || matches(query, boardFields(b)) || hits.some((h) => h.b.id === b.id)))
    .sort((a, b) => Number(b.firmwares.length > 0) - Number(a.firmwares.length > 0)) // mạch đã có firmware lên trước
  const total = boards.reduce((n, b) => n + b.firmwares.length, 0)

  return (
    <div className="finder">
      <form className="finder-bar" role="search" action="/firmware" onSubmit={(e) => e.preventDefault()}>
        <div className="finder-input">
          <Icon name="search" />
          <input ref={input} type="search" name="q" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off"
            placeholder={`Tìm trong ${total} firmware: đồng hồ, Waze, tiếng Anh, ESP32-C3…`} aria-label="Tìm firmware hoặc mạch" />
          {q ? <button type="button" className="finder-clear" onClick={() => { setQ(''); input.current?.focus() }} aria-label="Xoá"><Icon name="close" /></button>
            : <kbd aria-hidden="true">/</kbd>}
        </div>
        <div className="finder-chips" role="group" aria-label="Lọc theo chip">
          <button type="button" className={!chip ? 'on' : ''} aria-pressed={!chip} onClick={() => setChip('')}>Mọi chip</button>
          {chips.map((c) => <button key={c} type="button" className={chip === c ? 'on' : ''} aria-pressed={chip === c} onClick={() => setChip(chip === c ? '' : c)}>{c}</button>)}
        </div>
      </form>

      {query && (
        <p className="finder-sum" role="status">
          {hits.length || shown.length
            ? <>Tìm thấy <b>{hits.length} firmware</b>{shown.length ? <> trên <b>{shown.length} mạch</b></> : null} cho “{query}”.</>
            : <>Không thấy kết quả cho “{query}”.</>}
        </p>
      )}

      {hits.length > 0 && (
        <div className="fw-hits">
          {hits.map(({ b, f }) => (
            <Link key={f.id} href={fwHref(b, f)} className="fw-hit">
              <span className="dd-ico"><Icon name={resolveIcon(f.icon) || 'chip'} /></span>
              <span className="fw-hit-main">
                <b>{splitLabel(f.name).text}</b>
                <small>{splitLabel(b.name).text} · v{f.version}{f.release_date ? ` · ${dateVN(f.release_date)}` : ''}</small>
              </span>
              <FwTag f={f} />
              <Icon name="chevron-right" />
            </Link>
          ))}
        </div>
      )}

      {query && !hits.length && !shown.length ? (
        <div className="card empty finder-empty">
          <p>Thử từ khoá khác, viết không dấu cũng được:</p>
          <div className="finder-chips">{SUGGEST.map((s) => <button key={s} type="button" onClick={() => { setQ(s); setChip('') }}>{s}</button>)}</div>
        </div>
      ) : shown.length > 0 && (
        <>
          <h2 className="finder-h">{query ? 'Mạch phù hợp' : 'Chọn mạch của bạn'}</h2>
          <div className="grid g3 bcards">
            {shown.map((b) => (
              <Link key={b.id} href={`/mach/${b.slug}`} className="card bcard">
                <BoardArt b={b} f={b.firmwares[0]} />
                <div className="bcard-body">
                  <span className="pcard-cat">{[b.chip, b.flash && `flash ${b.flash}`].filter(Boolean).join(' · ')}</span>
                  <h3>{splitLabel(b.name).text}</h3>
                  <p>{plainText(b.summary)}</p>
                  {b.firmwares.length > 0 && (
                    <div className="bcard-fws">
                      {b.firmwares.slice(0, 4).map((f: Row) => <span key={f.id} className="fw-pill"><Icon name={resolveIcon(f.icon) || 'chip'} /> {fwShort(f)}</span>)}
                    </div>
                  )}
                  <div className={`go ${b.firmwares.length ? 'ok' : 'soon'}`}>
                    <span>{b.firmwares.length ? `${b.firmwares.length} firmware · Chọn & nạp` : 'Sắp có firmware'}</span>
                    <Icon name="arrow-right" />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
