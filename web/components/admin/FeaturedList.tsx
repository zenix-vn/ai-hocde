'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ApiError, call } from '@/lib/client-api'
import { HOME_SHELF } from '@/lib/shelf'
import { Empty, Icon, useUi } from './ui'
import { Price, Thumb, fold, n, stockOf, type Row } from './ProductList'

/*
 * Tab "Nổi bật" của trang Sản phẩm: chọn sản phẩm cho lưới trang chủ và xếp thứ tự (kéo thả, nút mũi tên, chọn vị trí).
 * Chỉ ghi khi bấm Lưu; thứ tự này không đụng tới thứ tự ở trang Cửa hàng.
 */

const PICK = 12

/** Sản phẩm nổi bật theo thứ tự hiển thị; featured_pos=0 (mới tick ở form) đứng cuối. Khớp featuredOrder trong server/featured.go. */
export const featuredOf = (rows: Row[]) => rows.filter((r) => n(r.featured)).sort((a, b) =>
  Number(!n(a.featured_pos)) - Number(!n(b.featured_pos)) || n(a.featured_pos) - n(b.featured_pos) || n(a.position) - n(b.position) || n(a.id) - n(b.id))

export default function FeaturedList({ rows, onSaved, onReload }: { rows: Row[]; onSaved: (ids: number[]) => void; onReload: () => void }) {
  const { toast } = useUi()
  const [draft, setDraft] = useState<number[] | null>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')

  const byId = useMemo(() => new Map(rows.map((r) => [n(r.id), r])), [rows])
  const saved = useMemo(() => featuredOf(rows).map((r) => n(r.id)), [rows])
  const ids = (draft ?? saved).filter((id) => byId.has(id))
  const dirty = ids.join() !== saved.join()

  useEffect(() => {
    if (!dirty) return
    const f = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', f)
    return () => window.removeEventListener('beforeunload', f)
  }, [dirty])

  const move = (id: number, to: number) => {
    const next = ids.filter((x) => x !== id)
    next.splice(Math.max(0, Math.min(to, next.length)), 0, id)
    if (next.join() !== ids.join()) setDraft(next)
  }

  async function save() {
    setBusy(true)
    try {
      await call('/api/admin/featured', { method: 'PUT', admin: true, json: { ids, before: saved } })
      onSaved(ids)
      setDraft(null)
      toast('ok', 'Đã lưu, trang chủ hiện theo thứ tự mới.')
    } catch (e) {
      toast('warn', (e as Error).message)
      if (e instanceof ApiError && e.status === 409) { setDraft(null); onReload() }
    } finally { setBusy(false) }
  }

  // Ô thứ mấy trên trang chủ (bỏ qua sản phẩm đang ẩn); 0 = không hiện.
  let slot = 0
  const slots = new Map(ids.map((id) => [id, n(byId.get(id)!.visible) ? ++slot : 0]))
  const free = HOME_SHELF - slot

  const s = fold(q.trim())
  const found = rows.filter((r) => !ids.includes(n(r.id)) && (!s || fold(`${r.name} ${r.sku ?? ''}`).includes(s)))
    .sort((a, b) => n(b.visible) - n(a.visible))

  return (
    <>
      <div className="ft-bar">
        <p>
          Trang chủ hiện {HOME_SHELF} sản phẩm đầu tiên theo thứ tự này. Kéo thả ảnh hoặc dùng nút mũi tên để xếp.
          {free > 0 && <> Còn {free} ô trống: trang chủ tự điền sản phẩm khác, còn hàng trước.</>}
        </p>
        {dirty && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setDraft(null)}><Icon n="undo" />Hoàn tác</button>}
        <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={save}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu thứ tự'}</button>
      </div>

      {ids.length === 0 ? <div className="card"><Empty icon="⭐" title="Chưa có sản phẩm nổi bật, thêm ở danh sách bên dưới" /></div> : (
        <ol className="ft-grid">
          {ids.map((id, i) => {
            const r = byId.get(id)!
            const st = stockOf(r)
            const at = slots.get(id)!
            const why = !at ? 'Đang ẩn, không hiện' : at > HOME_SHELF ? `Ngoài ${HOME_SHELF} ô đầu, không hiện` : ''
            return (
              <li key={id} className={`pl-card ft-card${why ? ' off' : ''}${drag === id ? ' drag' : ''}`} draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(r.name)); setDrag(id) }}
                onDragEnter={() => { if (drag !== null && drag !== id) move(drag, i) }}
                onDragOver={(e) => { if (drag !== null) e.preventDefault() }}
                onDrop={(e) => e.preventDefault()}
                onDragEnd={() => setDrag(null)}>
                <div className="pl-media">
                  <Thumb r={r} big />
                  <span className="ft-no">{i + 1}</span>
                  {why && <span className="pl-vc">{why}</span>}
                </div>
                <div className="pl-body">
                  <Link className="pl-name" href={`/admin/products/${id}`} draggable={false}>{String(r.name)}</Link>
                  <div className="pl-row"><Price r={r} /><span className={`pl-stock ${st.tone}`}>{st.label}</span></div>
                  <div className="ft-act">
                    <button type="button" className="btn btn-ghost btn-sm" disabled={i === 0} onClick={() => move(id, i - 1)} title="Lên trước" aria-label={`Đưa ${r.name} lên trước`}>←</button>
                    <select value={i} onChange={(e) => move(id, Number(e.target.value))} aria-label={`Vị trí của ${r.name}`}>
                      {ids.map((_, k) => <option key={k} value={k}>{k + 1}</option>)}
                    </select>
                    <button type="button" className="btn btn-ghost btn-sm" disabled={i === ids.length - 1} onClick={() => move(id, i + 1)} title="Ra sau" aria-label={`Đưa ${r.name} ra sau`}>→</button>
                    <button type="button" className="btn btn-danger btn-sm" onClick={() => setDraft(ids.filter((x) => x !== id))} title="Bỏ khỏi nổi bật" aria-label={`Bỏ ${r.name} khỏi nổi bật`}><Icon n="x" /></button>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}

      <section className="card ft-add">
        <h2>Thêm sản phẩm nổi bật</h2>
        <label className="pl-search">
          <Icon n="search" />
          <input type="search" placeholder="Tìm theo tên, SKU…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm sản phẩm để thêm" />
        </label>
        <ul>
          {found.slice(0, PICK).map((r) => {
            const st = stockOf(r)
            return (
              <li key={String(r.id)}>
                <Thumb r={r} />
                <span className="ft-name"><b>{String(r.name)}</b><span className="pl-line"><Price r={r} /><span className={`pl-stock ${st.tone}`}>{st.label}</span>{!n(r.visible) && <span className="pl-tag hid">Đang ẩn</span>}</span></span>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setDraft([...ids, n(r.id)])} aria-label={`Thêm ${r.name} vào nổi bật`}><Icon n="plus" />Thêm</button>
              </li>
            )
          })}
        </ul>
        {found.length === 0 && <p className="muted">Không có sản phẩm phù hợp.</p>}
        {found.length > PICK && <p className="muted">Còn {found.length - PICK} sản phẩm khác, gõ tên để tìm.</p>}
      </section>
    </>
  )
}
