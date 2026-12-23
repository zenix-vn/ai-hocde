'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { call, ApiError } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { thumbOf } from '@/lib/img'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

/*
 * Xuất sản phẩm sang file "Đăng hàng loạt" của Shopee.
 * 1) Tải các bản mẫu từ Shopee lên (mỗi bản một nhóm ngành hàng)  2) ghép danh mục → ngành hàng, chọn vận chuyển…
 * 3) chọn sản phẩm → tải file (mỗi bản mẫu một file; nhiều file thì gói .zip).
 */

interface SCat { id: string; tpl: number; label: string; name: string; dts: [number, number] }
interface SChan { key: string; label: string; auto: boolean; max?: number }
interface Tpl { id: number; name: string; uploaded_at: string; groups: string[]; cat_count: number }
interface Conf {
  cat_map: Record<string, string>; prod_cat: Record<string, string>; channels: Record<string, boolean>
  brand: string; length: number; width: number; height: number; dts: number; stock: number; markup: number
}
interface Item {
  id: number; name: string; image: string; category_id: number; visible: boolean; shopee_cat: string; from_product: boolean
  tpl: number; variants: number; price_min: number; price_max: number; errors: string[]; warnings: string[]
}
interface State {
  templates: Tpl[]; shopee_cats: SCat[]; channels: SChan[]; conf: Conf
  categories: { id: number; name: string; count: number }[]; products: Item[]; added?: number; replaced?: number
}

const H = { 'X-Requested-With': 'aihd' }

/** Ô chọn ngành hàng Shopee, nhóm theo ngành cấp 1. */
function CatSelect({ cats, value, onChange, empty, label }: { cats: SCat[]; value: string; onChange: (v: string) => void; empty: string; label: string }) {
  const groups = useMemo(() => {
    const m = new Map<string, SCat[]>()
    for (const c of cats) {
      const g = c.name.split('/')[0]
      m.set(g, [...(m.get(g) ?? []), c])
    }
    return [...m.entries()]
  }, [cats])
  return (
    <select className="sp-sel" value={value} onChange={(e) => onChange(e.target.value)} aria-label={label}>
      <option value="">{empty}</option>
      {groups.map(([g, list]) => (
        <optgroup key={g} label={g}>
          {list.map((c) => <option key={c.id} value={c.id}>{c.name.split('/').slice(1).join(' › ') || c.name} ({c.id})</option>)}
        </optgroup>
      ))}
    </select>
  )
}

export default function ShopeeExport() {
  const { toast } = useUi()
  const [st, setSt] = useState<State | null>(null)
  const [conf, setConf] = useState<Conf | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [pick, setPick] = useState<Set<number>>(new Set())
  const [tab, setTab] = useState<'ready' | 'fix' | 'all'>('ready')
  const [adding, setAdding] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const first = useRef(true)

  const apply = useCallback((s: State) => {
    setSt(s); setConf(s.conf)
    // lần đầu: chọn sẵn mọi sản phẩm đang bán đã sẵn sàng
    if (first.current) { first.current = false; setPick(new Set(s.products.filter((p) => p.visible && !p.errors.length).map((p) => p.id))) }
    else setPick((old) => new Set([...old].filter((id) => s.products.some((p) => p.id === id && !p.errors.length))))
  }, [])
  useEffect(() => { call<State>('/api/admin/shopee', { admin: true }).then(apply).catch((e) => setErr(e.message)) }, [apply])

  const dirty = !!(st && conf && JSON.stringify(st.conf) !== JSON.stringify(conf))
  async function save(next?: Conf, quiet?: boolean) {
    const c = next ?? conf
    if (!c) return
    setBusy('save')
    try {
      apply(await call<State>('/api/admin/shopee/conf', { method: 'PUT', json: c, admin: true }))
      if (!quiet) toast('ok', 'Đã lưu cài đặt xuất Shopee.')
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy('')
  }

  async function upload(files: FileList) {
    if (!files.length) return
    setBusy('upload')
    try {
      const fd = new FormData()
      for (const f of Array.from(files)) fd.append('file', f)
      const res = await fetch('/api/admin/shopee/template', { method: 'POST', body: fd, credentials: 'same-origin', headers: H })
      const d = await res.json().catch(() => null)
      if (!res.ok) throw new Error(d?.error ?? `Lỗi ${res.status}`)
      const s = d as State
      apply(s); setAdding(false)
      toast('ok', `Đã thêm ${s.added ?? files.length} bản mẫu${s.replaced ? `, thay ${s.replaced} bản cũ cùng nhóm ngành` : ''} — tổng ${s.shopee_cats.length} ngành hàng.`)
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy('')
    if (fileRef.current) fileRef.current.value = ''
  }

  async function removeTpl(t: Tpl) {
    if (!confirm(`Xoá bản mẫu “${t.groups.join(', ')}”? Sản phẩm thuộc các ngành hàng này sẽ không xuất được tới khi tải lại bản mẫu.`)) return
    setBusy('del')
    try { apply(await call<State>(`/api/admin/shopee/template/${t.id}`, { method: 'DELETE', admin: true })); toast('ok', 'Đã xoá bản mẫu.') }
    catch (e) { toast('warn', (e as Error).message) }
    setBusy('')
  }

  async function exportFile() {
    if (dirty) await save(undefined, true)
    setBusy('export')
    try {
      const res = await fetch('/api/admin/shopee/export', {
        method: 'POST', credentials: 'same-origin', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: [...pick] }),
      })
      if (!res.ok) {
        if (res.status === 401) window.dispatchEvent(new Event('admin-401'))
        const d = (res.headers.get('content-type') ?? '').includes('json') ? await res.json() : null
        throw new ApiError(d?.error ?? `Lỗi ${res.status}`, res.status)
      }
      const [n, rows, , files] = (res.headers.get('X-Shopee-Report') ?? '').split(',').map(Number)
      const name = /filename="([^"]+)"/.exec(res.headers.get('Content-Disposition') ?? '')?.[1] ?? 'shopee.xlsx'
      const url = URL.createObjectURL(await res.blob())
      const a = document.createElement('a'); a.href = url; a.download = name
      document.body.appendChild(a); a.click(); a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
      toast('ok', files > 1
        ? `Đã xuất ${n} sản phẩm thành ${files} file (gói .zip, mỗi file một nhóm ngành). Giải nén rồi tải từng file lên Shopee → Đăng hàng loạt.`
        : `Đã xuất ${n || pick.size} sản phẩm (${rows || '?'} dòng). Tải file lên Shopee → Đăng hàng loạt.`)
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy('')
  }

  const items = st?.products ?? []
  const ready = items.filter((p) => !p.errors.length)
  const fix = items.filter((p) => p.errors.length)
  const shown = tab === 'ready' ? ready : tab === 'fix' ? fix : items
  const catName = useMemo(() => Object.fromEntries((st?.shopee_cats ?? []).map((c) => [c.id, c.name])), [st])
  const tplName = useMemo(() => Object.fromEntries((st?.templates ?? []).map((t) => [t.id, t.groups.join(', ')])), [st])
  const pickFiles = useMemo(() => new Set((st?.products ?? []).filter((p) => pick.has(p.id)).map((p) => p.tpl)).size, [st, pick])
  const ourCat = useMemo(() => Object.fromEntries((st?.categories ?? []).map((c) => [c.id, c.name])), [st])

  if (err) return <Flash kind="warn">{err}</Flash>
  if (!st || !conf) return <><div className="adm-head"><h1>Xuất sang Shopee</h1></div><Skeleton /></>
  const tpls = st.templates
  const has = tpls.length > 0
  const set = <K extends keyof Conf>(k: K, v: Conf[K]) => setConf({ ...conf, [k]: v })
  const numIn = (k: 'length' | 'width' | 'height' | 'dts' | 'stock' | 'markup', label: string, suffix: string, help?: string) => (
    <label className="sp-field">{label}
      <span className="sp-affix"><input type="number" inputMode="decimal" value={conf[k] || ''} placeholder="0" onChange={(e) => set(k, Number(e.target.value) || 0)} /><em>{suffix}</em></span>
      {help && <small>{help}</small>}
    </label>
  )
  const allReady = shown.filter((p) => !p.errors.length)
  const allOn = allReady.length > 0 && allReady.every((p) => pick.has(p.id))

  return (
    <div className="sp">
      <Link className="adm-back" href="/admin/products"><Icon n="back" />Sản phẩm</Link>
      <div className="adm-head" style={{ marginTop: 8 }}>
        <h1>Xuất sang Shopee</h1>
        <span className="sub">Tạo file Excel “Đăng hàng loạt” để đưa sản phẩm lên shop Shopee</span>
      </div>

      {/* 1. Bản mẫu */}
      <section className="card sp-card">
        <h2><span className="sp-step">1</span> Bản mẫu ngành hàng Shopee</h2>
        {(!has || adding) && <>
          <ol className="sp-how">
            <li>Vào <b>Kênh Người Bán Shopee</b> → <b>Sản phẩm</b> → <b>Đăng hàng loạt</b> (Mass upload) → <b>Tải bản mẫu</b>.</li>
            <li>Chọn <b>một nhóm ngành hàng</b> (VD: Thiết bị điện tử, Đồ chơi, Sở thích & Sưu tầm…) rồi tải file .xlsx. Làm lại với từng nhóm ngành shop sẽ đăng.</li>
            <li>Chọn <b>một hoặc nhiều file</b> ở đây. Khi xuất, mỗi sản phẩm tự dùng bản mẫu chứa ngành hàng của nó. Tải lại cùng nhóm ngành sẽ thay bản cũ.</li>
          </ol>
          <label className={`sp-drop${busy === 'upload' ? ' busy' : ''}`}>
            <input ref={fileRef} type="file" accept=".xlsx" multiple onChange={(e) => e.target.files && upload(e.target.files)} disabled={busy === 'upload'} />
            <Icon n="fw" /> {busy === 'upload' ? 'Đang đọc bản mẫu…' : <>Chọn các file <b>Shopee_mass_upload_….xlsx</b></>}
          </label>
          {has && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(false)}>Huỷ</button>}
        </>}
        {has && <>
          <div className="sp-tpls">
            {tpls.map((t) => (
              <div key={t.id} className="sp-tpl">
                <Icon n="page" />
                <div>
                  <b>{t.groups.join(' · ') || t.name}</b>
                  <span>{t.cat_count} ngành hàng · {t.name} · {new Date(t.uploaded_at).toLocaleString('vi-VN')}</span>
                </div>
                <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => removeTpl(t)} aria-label={`Xoá bản mẫu ${t.groups.join(', ')}`}><Icon n="trash" /></button>
              </div>
            ))}
          </div>
          {!adding && <div><button type="button" className="btn btn-ghost btn-sm" onClick={() => setAdding(true)}><Icon n="plus" />Thêm bản mẫu ngành hàng</button></div>}
        </>}
      </section>

      {has && <>
        {/* 2. Cài đặt */}
        <section className="card sp-card">
          <h2><span className="sp-step">2</span> Cài đặt xuất</h2>
          <h3>Danh mục → ngành hàng Shopee</h3>
          <p className="muted small">Mỗi danh mục trên web ứng với một ngành hàng Shopee. Có thể đổi riêng từng sản phẩm ở bảng bên dưới.</p>
          <div className="sp-map">
            {st.categories.map((c) => (
              <div key={c.id} className="sp-map-row">
                <span><b>{c.name}</b><small>{c.count} sản phẩm</small></span>
                <span className="sp-arrow">→</span>
                <CatSelect cats={st.shopee_cats} value={conf.cat_map[String(c.id)] ?? ''} label={`Ngành hàng Shopee cho ${c.name}`}
                  empty="— Chọn ngành hàng —" onChange={(v) => set('cat_map', { ...conf.cat_map, [String(c.id)]: v })} />
              </div>
            ))}
          </div>

          <h3>Đơn vị vận chuyển</h3>
          <div className="sp-chan">
            {st.channels.map((ch) => ch.auto
              ? <span key={ch.key} className="sp-ch auto" title="Shopee tự bật/tắt theo điều kiện của kênh">{ch.label}<small>Shopee tự đặt</small></span>
              : (
                <label key={ch.key} className={`sp-ch${conf.channels[ch.key] ? ' on' : ''}`}>
                  <input type="checkbox" checked={!!conf.channels[ch.key]} onChange={(e) => set('channels', { ...conf.channels, [ch.key]: e.target.checked })} />
                  {ch.label}{ch.max ? <small>giá ≤ {formatVnd(ch.max)}</small> : null}
                </label>
              ))}
          </div>
          <p className="muted small">Chỉ bật kênh mà shop đã bật trong Shopee (Thiết lập vận chuyển). Kênh có giới hạn giá sẽ tự tắt với sản phẩm đắt hơn.</p>

          <h3>Thông tin chung</h3>
          <div className="sp-grid">
            {numIn('markup', 'Cộng thêm vào giá', '%', 'Bù phí sàn. Giá làm tròn lên nghìn. 0 = giữ giá web.')}
            {numIn('stock', 'Tồn kho khai báo', 'cái', 'Cho sản phẩm không theo dõi kho hoặc hàng đặt trước.')}
            {numIn('dts', 'Chuẩn bị hàng đặt trước', 'ngày', 'Chỉ áp dụng cho sản phẩm “Hàng đặt trước”.')}
            <label className="sp-field">Mã thương hiệu Shopee
              <input type="text" inputMode="numeric" value={conf.brand} placeholder="Để trống nếu không có" onChange={(e) => set('brand', e.target.value.replace(/\D/g, ''))} />
              <small>Số ID thương hiệu trên Shopee. Trống = chọn sau trên Shopee.</small>
            </label>
          </div>
          <div className="sp-grid">
            {numIn('length', 'Dài (gói hàng)', 'cm')}
            {numIn('width', 'Rộng', 'cm')}
            {numIn('height', 'Cao', 'cm', 'Để trống = không khai kích thước.')}
          </div>
          <p className="muted small">Cân nặng lấy theo từng sản phẩm (ô “Cân nặng đã đóng gói”), chưa nhập thì dùng mặc định ở <Link href="/admin/settings#spx">Cài đặt → Giao hàng SPX</Link>.</p>
          <div className="sp-save">
            <button type="button" className="btn btn-primary btn-sm" disabled={!dirty || busy === 'save'} onClick={() => save()}><Icon n="save" />{busy === 'save' ? 'Đang lưu…' : 'Lưu & kiểm tra lại'}</button>
            {dirty && <span className="muted small">Có thay đổi chưa lưu</span>}
          </div>
        </section>

        {/* 3. Sản phẩm */}
        <section className="card sp-card">
          <h2><span className="sp-step">3</span> Chọn sản phẩm</h2>
          <div className="sp-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'ready'} onClick={() => setTab('ready')}>Sẵn sàng <span className="ok">{ready.length}</span></button>
            <button role="tab" aria-selected={tab === 'fix'} onClick={() => setTab('fix')}>Cần sửa <span className="bad">{fix.length}</span></button>
            <button role="tab" aria-selected={tab === 'all'} onClick={() => setTab('all')}>Tất cả <span>{items.length}</span></button>
          </div>
          <div className="tbl-wrap">
            <table className="adm-table sp-table">
              <thead><tr>
                <th style={{ width: 1 }}><input type="checkbox" aria-label="Chọn tất cả sản phẩm sẵn sàng" checked={allOn} disabled={!allReady.length}
                  onChange={(e) => setPick((o) => { const n = new Set(o); for (const p of allReady) { if (e.target.checked) n.add(p.id); else n.delete(p.id) } return n })} /></th>
                <th>Sản phẩm</th><th>Ngành hàng Shopee</th><th>Giá trên Shopee</th><th>Kiểm tra</th>
              </tr></thead>
              <tbody>
                {shown.map((p) => {
                  const bad = p.errors.length > 0
                  return (
                    <tr key={p.id} className={bad ? 'sp-bad' : pick.has(p.id) ? 'sp-on' : ''}>
                      <td><input type="checkbox" checked={pick.has(p.id)} disabled={bad} aria-label={`Chọn ${p.name}`}
                        onChange={(e) => setPick((o) => { const n = new Set(o); if (e.target.checked) n.add(p.id); else n.delete(p.id); return n })} /></td>
                      <td>
                        <div className="sp-prod">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          {p.image ? <img src={thumbOf(p.image)} alt="" /> : <span className="sp-noimg"><Icon n="box" /></span>}
                          <span>
                            <Link href={`/admin/products/${p.id}`} target="_blank">{p.name}</Link>
                            <small>{ourCat[p.category_id] ?? 'Chưa có danh mục'}{p.variants ? ` · ${p.variants} phân loại` : ''}{!p.visible && ' · đang ẩn trên web'}</small>
                          </span>
                        </div>
                      </td>
                      <td>
                        <CatSelect cats={st.shopee_cats} value={p.from_product ? p.shopee_cat : ''} label={`Ngành hàng cho ${p.name}`}
                          empty={!p.from_product && p.shopee_cat ? `Theo danh mục: ${(catName[p.shopee_cat] ?? '').split('/').pop()}` : '— Chọn ngành hàng —'}
                          onChange={(v) => { const pc = { ...conf.prod_cat }; if (v) pc[String(p.id)] = v; else delete pc[String(p.id)]; const next = { ...conf, prod_cat: pc }; setConf(next); save(next, true) }} />
                        {p.tpl > 0 && tpls.length > 1 && <small className="sp-tplof">Bản mẫu: {tplName[p.tpl]}</small>}
                      </td>
                      <td className="sp-price">{p.price_min ? (p.price_max > p.price_min ? <>{formatVnd(p.price_min)} – {formatVnd(p.price_max)}</> : formatVnd(p.price_min)) : '—'}</td>
                      <td className="sp-check">
                        {bad
                          ? <ul className="sp-err">{p.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
                          : <span className="sp-okay"><Icon n="save" />Sẵn sàng</span>}
                        {p.warnings.length > 0 && (
                          <details className="sp-warn"><summary>{p.warnings.length} lưu ý</summary><ul>{p.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></details>
                        )}
                      </td>
                    </tr>
                  )
                })}
                {shown.length === 0 && <tr><td colSpan={5} className="muted" style={{ textAlign: 'center', padding: 28 }}>{tab === 'fix' ? 'Không có sản phẩm nào cần sửa.' : 'Chưa có sản phẩm nào sẵn sàng — xem tab “Cần sửa”.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <div className="sp-bar">
          <span><b>{pick.size}</b> sản phẩm đã chọn{pickFiles > 1 && <> · {pickFiles} file (gói .zip)</>}{dirty && <> · <em>cài đặt chưa lưu sẽ được lưu khi xuất</em></>}</span>
          <button type="button" className="btn btn-primary" disabled={!pick.size || !!busy} onClick={exportFile}>
            <Icon n="fw" />{busy === 'export' ? 'Đang tạo file…' : pickFiles > 1 ? `Tải ${pickFiles} file Excel cho Shopee` : 'Tải file Excel cho Shopee'}
          </button>
        </div>
        <p className="muted small sp-after">Sau khi tải: vào Shopee → <b>Đăng hàng loạt</b> → <b>Tải lên tập tin</b>. Shopee sẽ báo lỗi từng dòng (nếu có) và đưa sản phẩm vào mục chờ đăng — kiểm tra thuộc tính ngành hàng rồi bấm đăng.</p>
      </>}
    </div>
  )
}
