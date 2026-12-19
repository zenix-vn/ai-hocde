'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { call } from '@/lib/client-api'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { matches } from '@/lib/search'
import { formatVnd } from '@/lib/text'
import { Flash } from '@/components/admin/Shell'
import { Empty, Icon, Skeleton, useUi } from '@/components/admin/ui'
import { Icon as SiteIcon } from '@/components/Icon'

type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

/**
 * Quản trị firmware theo kiểu "sản phẩm + biến thể": mỗi mạch (mạch + màn hình) là một khối, các firmware chạy trên
 * mạch đó là biến thể bên trong. Thay cho bảng phẳng chung của /admin/[res] (route tĩnh này được ưu tiên).
 */
export default function FirmwareAdmin() {
  const { toast, confirm } = useUi()
  const [boards, setBoards] = useState<Row[] | null>(null)
  const [fws, setFws] = useState<Row[]>([])
  const [sale, setSale] = useState<Record<number, Row>>({})
  const [err, setErr] = useState('')
  const [q, setQ] = useState('')
  const [hideEmpty, setHideEmpty] = useState(false)

  const load = useCallback(() => {
    setErr('')
    Promise.all([
      call<{ rows: Row[] }>('/api/admin/res/boards', { admin: true }),
      call<{ rows: Row[] }>('/api/admin/res/firmwares', { admin: true }),
      call<{ rows: Row[] }>('/api/admin/res/products', { admin: true }).catch(() => ({ rows: [] as Row[] })),
    ]).then(([b, f, p]) => {
      setBoards(b.rows)
      setFws(f.rows)
      const m: Record<number, Row> = {}
      for (const r of p.rows) if (r.firmware_id) m[r.firmware_id] = r
      setSale(m)
    }).catch((e) => setErr(e.message))
  }, [])
  useEffect(load, [load])

  async function del(f: Row) {
    const ok = await confirm({ title: `Xoá firmware “${splitLabel(f.name).text}”?`, text: 'Thao tác này không thể hoàn tác. Muốn tạm ẩn thì bỏ “Hiển thị” trong trang sửa.', ok: 'Xoá', danger: true })
    if (!ok) return
    try {
      await call(`/api/admin/res/firmwares/${f.id}`, { method: 'DELETE', admin: true })
      toast('ok', 'Đã xoá firmware.')
      load()
    } catch (e) { toast('warn', (e as Error).message) }
  }

  const groups = useMemo(() => {
    if (!boards) return []
    const known = new Set(boards.map((b) => b.id))
    const list = [...boards, ...(fws.some((f) => !known.has(f.board_id)) ? [{ id: -1, name: 'Chưa gán mạch', orphan: true }] : [])]
    const query = q.trim()
    return list.map((b) => {
      const mine = fws.filter((f) => (b.orphan ? !known.has(f.board_id) : f.board_id === b.id))
      const boardHit = !query || matches(query, [b.name, b.chip, b.display, b.flash, b.slug])
      const items = boardHit ? mine : mine.filter((f) => matches(query, [f.name, f.slug, f.version, f.summary]))
      return { b, all: mine, items, show: (boardHit || items.length > 0) && !(hideEmpty && mine.length === 0) }
    }).filter((g) => g.show)
  }, [boards, fws, q, hideEmpty])

  if (err && !boards) return <Flash kind="warn">{err}</Flash>
  if (!boards) return <><div className="adm-head"><h1>&nbsp;</h1></div><Skeleton /></>

  const emptyBoards = boards.filter((b) => !fws.some((f) => f.board_id === b.id)).length
  return (
    <>
      <div className="adm-head">
        <h1>Firmware</h1>
        <span className="badge" style={{ alignSelf: 'center' }}>{fws.length} firmware · {boards.length} mạch</span>
        <span className="sp" />
        <Link className="btn btn-ghost" href="/admin/boards/new"><Icon n="chip" />Thêm mạch</Link>
        <Link className="btn btn-primary" href="/admin/firmwares/new"><Icon n="plus" />Thêm firmware</Link>
        <p className="sub">Mỗi khối là một <b>mạch + màn hình</b> (như một sản phẩm); các firmware bên trong là <b>biến thể</b> khách chọn trên trang mạch.</p>
      </div>
      {err && <Flash kind="warn">{err}</Flash>}

      <div className="shop-bar">
        <input className="search" type="search" placeholder="Tìm firmware hoặc mạch (không cần dấu)…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm kiếm" />
        {emptyBoards > 0 && (
          <div className="adm-seg" style={{ margin: 0 }}>
            <button type="button" className={hideEmpty ? 'on' : ''} aria-pressed={hideEmpty} onClick={() => setHideEmpty(!hideEmpty)}>Ẩn {emptyBoards} mạch chưa có firmware</button>
          </div>
        )}
      </div>

      {groups.length === 0 && <div className="card"><Empty icon="🔍" title="Không tìm thấy kết quả" /></div>}

      <div className="fwa-list">
        {groups.map(({ b, all, items }) => (
          <section key={b.id} className={`fwa-board${b.visible === 0 ? ' off' : ''}`}>
            <header className="fwa-head">
              <span className="fwa-ico"><SiteIcon name={resolveIcon(b.icon) || 'board'} /></span>
              <div className="fwa-title">
                {b.orphan ? <h2>{b.name}</h2> : <h2><Link href={`/admin/boards/${b.id}`}>{splitLabel(b.name).text}</Link></h2>}
                {!b.orphan && (
                  <div className="fwa-meta">
                    {[b.chip, b.display, b.flash && `flash ${b.flash}`].filter(Boolean).map((t) => <span key={t}>{t}</span>)}
                    {b.visible === 0 && <span className="badge">Mạch đang ẩn</span>}
                  </div>
                )}
              </div>
              <span className="fwa-count">{all.length ? `${all.length} firmware` : 'Chưa có firmware'}</span>
              {!b.orphan && (
                <div className="fwa-actions">
                  <a className="btn btn-ghost btn-sm" href={`/mach/${b.slug}`} target="_blank" rel="noopener" title="Xem trang mạch"><Icon n="ext" /><span className="hide-sm">Xem</span></a>
                  <Link className="btn btn-ghost btn-sm" href={`/admin/boards/${b.id}`}><Icon n="edit" /><span className="hide-sm">Sửa mạch</span></Link>
                  <Link className="btn btn-primary btn-sm" href={`/admin/firmwares/new?board_id=${b.id}`}><Icon n="plus" />Firmware</Link>
                </div>
              )}
            </header>

            {items.length > 0 ? (
              <ul className="fwa-variants">
                {items.map((f) => {
                  const p = sale[f.id]
                  return (
                    <li key={f.id} className={f.visible === 0 ? 'off' : ''}>
                      <span className="fwa-vico"><SiteIcon name={resolveIcon(f.icon) || 'chip'} /></span>
                      <Link className="fwa-vmain" href={`/admin/firmwares/${f.id}`}>
                        <b>{splitLabel(f.name).text}</b>
                        <small><code>{f.slug}</code> · v{f.version || '—'}{f.release_date ? ` · ${f.release_date}` : ''}</small>
                      </Link>
                      <span className="fwa-tags">
                        {f.visible === 0 ? <span className="badge">Ẩn</span> : <span className="badge on">Hiện</span>}
                        {p && p.visible !== 0 && <span className="badge paid" title="Đang phân phối qua cửa hàng (khoá tải công khai)">Cửa hàng · {Number(p.price) > 0 ? formatVnd(Number(p.price)) : 'Miễn phí'}</span>}
                        {f.manifest && !(p && p.visible !== 0) && <span className="badge confirmed">Nạp web</span>}
                        {Number(f.ota_enabled) === 1 && <span className="badge new" title={`Thiết bị build nhỏ hơn ${f.ota_build} sẽ tự cập nhật`}>OTA build {f.ota_build}</span>}
                      </span>
                      <span className="fwa-vactions">
                        <a className="btn btn-ghost btn-sm" href={`/mach/${b.slug}?fw=${f.slug}`} target="_blank" rel="noopener" title="Xem trên site" aria-label={`Xem ${f.slug} trên site`}><Icon n="ext" /></a>
                        <Link className="btn btn-ghost btn-sm" href={`/admin/firmwares/${f.id}`}><Icon n="edit" />Sửa</Link>
                        <button className="btn btn-danger btn-sm" onClick={() => del(f)} aria-label={`Xoá ${f.slug}`}><Icon n="trash" /></button>
                      </span>
                    </li>
                  )
                })}
              </ul>
            ) : (
              <div className="fwa-empty">
                Mạch này chưa có firmware.
                {!b.orphan && <Link href={`/admin/firmwares/new?board_id=${b.id}`}>Thêm firmware đầu tiên →</Link>}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  )
}
