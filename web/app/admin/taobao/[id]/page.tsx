'use client'

import { RichEditor } from '@/components/admin/RichEditor'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { normDraft, slugify, STATUS_LABEL, suggestPrice, thumb, type ImgMode, type TbDraft, type TbImage, type TbVariant } from '@/lib/taobao'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import type { Field } from '@/components/admin/Form'

interface Schema { fields: Field[] }

const BADGE = { new: 'new', translating: 'shipping', ready: 'confirmed', approved: 'done', error: 'err' } as const
const snap = (d: TbDraft | null) => (d ? JSON.stringify(d) : '')
type ImgList = 'images' | 'desc_images'
interface Conf { rate: number; markup: number; extra_vnd: number; image_ready?: boolean; image_model?: string }

export default function TaobaoDraft() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { toast, confirm } = useUi()
  const [d, setD] = useState<TbDraft | null>(null)
  const [saved, setSaved] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState('')
  const [log, setLog] = useState<string[]>([])
  const [cats, setCats] = useState<{ value: string; label: string }[]>([])
  const [showCn, setShowCn] = useState(false)
  const [showDesc, setShowDesc] = useState(false)
  const [defs, setDefs] = useState<Conf | null>(null)
  const [imgBusy, setImgBusy] = useState<Record<string, ImgMode>>({})
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    call<TbDraft>(`/api/admin/taobao/drafts/${id}`, { admin: true }).then((x) => { x = normDraft(x); setD(x); setSaved(snap(x)) }).catch((e) => setErr(e.message))
    call<Conf>('/api/admin/taobao/config', { admin: true }).then(setDefs).catch(() => {})
    call<Schema>('/api/admin/schema/products', { admin: true })
      .then((s) => setCats(s.fields.find((f) => f.name === 'category_id')?.options ?? []))
      .catch(() => {})
  }, [id])

  const dirty = !!d && snap(d) !== saved
  const set = <K extends keyof TbDraft>(k: K, v: TbDraft[K]) => setD((p) => (p ? { ...p, [k]: v } : p))
  const setVar = (i: number, patch: Partial<TbVariant>) => setD((p) => (p ? { ...p, variants: p.variants.map((v, k) => (k === i ? { ...v, ...patch } : v)) } : p))

  const save = useCallback(async (quiet = false) => {
    if (!d) return null
    try {
      let x = await call<TbDraft>(`/api/admin/taobao/drafts/${id}`, { method: 'PUT', json: d, admin: true })
      x = normDraft(x); setD(x); setSaved(snap(x))
      if (!quiet) toast('ok', 'Đã lưu nháp.')
      return x
    } catch (e) { toast('warn', (e as Error).message); return null }
  }, [d, id, toast])
  const saveRef = useRef(save)
  saveRef.current = save
  const imgN = Object.keys(imgBusy).length

  /** Sửa chữ Trung trong ảnh bằng model xuất ảnh (2 ảnh song song); xong thì tự lưu nháp. */
  async function editImages(list: ImgList, targets: TbImage[], mode: ImgMode) {
    if (!targets.length) return
    if (!defs?.image_ready) { toast('warn', 'Chưa chọn model sửa ảnh — vào Trợ lý AI → Model theo chức năng.'); return }
    if (targets.length > 1 && !(await confirm({
      title: mode === 'translate' ? `Dịch chữ trong ${targets.length} ảnh?` : `Xoá chữ Trung trong ${targets.length} ảnh?`,
      text: `Mỗi ảnh mất khoảng 10–60 giây và tính phí theo model ${defs.image_model}. Ảnh gốc vẫn được giữ để hoàn tác.`,
      ok: 'Bắt đầu',
    }))) return
    if (dirty && !(await save(true))) return
    setImgBusy((p) => ({ ...p, ...Object.fromEntries(targets.map((t) => [t.url, mode])) }))
    const queue = [...targets]
    let ok = 0, cost = 0
    const errs: string[] = []
    const worker = async () => {
      for (let im = queue.shift(); im; im = queue.shift()) {
        const cur = im
        try {
          const r = await call<{ url: string; cost: number }>(`/api/admin/taobao/drafts/${id}/image`, { method: 'POST', json: { url: cur.orig || cur.url, mode }, admin: true })
          ok++; cost += r.cost || 0
          setD((p) => (p ? { ...p, [list]: p[list].map((x) => (x.url === cur.url ? { ...x, url: r.url, orig: cur.orig || cur.url } : x)) } : p))
        } catch (e) { errs.push((e as Error).message) }
        finally { setImgBusy((p) => { const n = { ...p }; delete n[cur.url]; return n }) }
      }
    }
    await Promise.all([worker(), worker()])
    if (ok) { await new Promise((r) => setTimeout(r, 60)); await saveRef.current(true) }
    const c = cost ? ` · chi phí $${cost.toFixed(4)}` : ''
    if (errs.length) toast('warn', `Đã sửa ${ok}/${targets.length} ảnh${c}. Lỗi: ${errs[0]}`)
    else toast('ok', `Đã sửa ${ok} ảnh${c}. Ảnh gốc vẫn giữ — bấm “Gốc” để hoàn tác.`)
  }
  const restoreImg = (list: ImgList, im: TbImage) =>
    d && im.orig && set(list, d[list].map((x) => (x.url === im.url ? { url: im.orig!, pick: x.pick } : x)))

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() } }
    const leave = (e: BeforeUnloadEvent) => { if (dirty || busy || imgN) e.preventDefault() }
    window.addEventListener('keydown', key); window.addEventListener('beforeunload', leave)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('beforeunload', leave) }
  }, [dirty, busy, imgN, save])

  /** Dịch chạy nền ở server (model chậm có thể mất vài phút): hỏi lại mỗi 3 giây tới khi xong. */
  const poll = useCallback(async () => {
    setBusy('AI đang dịch… (model miễn phí có thể mất 1–3 phút, cứ để trang này mở)')
    const end = Date.now() + 6 * 60_000
    while (Date.now() < end) {
      await new Promise((r) => setTimeout(r, 3000))
      let x: TbDraft
      try { x = await call<TbDraft>(`/api/admin/taobao/drafts/${id}`, { admin: true }) } catch { continue }
      if (x.status === 'translating') continue
      x = normDraft(x); setD(x); setSaved(snap(x)); setBusy('')
      if (x.status === 'error') toast('warn', `Dịch lỗi: ${x.error}`)
      else toast('ok', 'Đã dịch xong — xem lại rồi duyệt.')
      return
    }
    setBusy('')
    toast('warn', 'Chờ quá lâu — tải lại trang sau ít phút để xem kết quả.')
  }, [id, toast])

  useEffect(() => { if (d?.status === 'translating' && !busy) poll() }, [d?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  async function translate() {
    if (dirty && !(await save(true))) return
    try {
      let x = await call<TbDraft>(`/api/admin/taobao/drafts/${id}/translate`, { method: 'POST', admin: true })
      x = normDraft(x); setD(x); setSaved(snap(x))
    } catch (e) { toast('warn', (e as Error).message) }
  }

  /** Đổi tỷ giá / lãi / phụ phí (của riêng nháp này) → tính lại giá bán sản phẩm + mọi phân loại. */
  function setRates(patch: Partial<Pick<TbDraft, 'rate' | 'markup' | 'extra_vnd' | 'cost_cny'>>) {
    setD((p) => {
      if (!p) return p
      const n = { ...p, ...patch }
      const f = (c: number) => suggestPrice(c, n.rate, n.markup, n.extra_vnd)
      if (patch.cost_cny !== undefined) return { ...n, price: f(n.cost_cny) } // chỉ sửa giá nhập chung
      return { ...n, price: f(n.cost_cny), variants: n.variants.map((v) => ({ ...v, price: f(v.cost_cny || n.cost_cny) })) }
    })
  }
  const setVarCost = (i: number, cost: number) => d && setVar(i, { cost_cny: cost, price: suggestPrice(cost, d.rate, d.markup, d.extra_vnd) })

  function moveImg(i: number, to: number) {
    if (!d || to < 0 || to >= d.images.length) return
    const a = [...d.images]; const [x] = a.splice(i, 1); a.splice(to, 0, x)
    set('images', a)
  }

  async function approve() {
    if (!d) return
    if (!form.current?.reportValidity()) return
    const imgs = [...d.images, ...d.desc_images].filter((i) => i.pick)
    const vars = d.variants.filter((v) => v.pick)
    if (!imgs.length && !(await confirm({ title: 'Chưa chọn ảnh nào', text: 'Vẫn tạo sản phẩm không có ảnh?', ok: 'Vẫn tạo' }))) return
    if (!(await confirm({
      title: 'Duyệt và tạo sản phẩm?',
      text: `Tạo sản phẩm "${d.name}" ${d.visible ? 'HIỆN ngay trên site' : 'ở dạng ẨN'}, ${imgs.length} ảnh${vars.length ? `, ${vars.length} phân loại` : ''}.`,
      ok: 'Tạo sản phẩm',
    }))) return
    if (dirty && !(await save(true))) return
    setBusy(`Đang tạo sản phẩm và tải ${imgs.length + new Set(vars.map((v) => v.image).filter(Boolean)).size} ảnh về máy chủ… (có thể mất nửa phút)`)
    setLog([])
    try {
      const r = await call<{ product_id: number; images: number; warnings: string[] }>(`/api/admin/taobao/drafts/${id}/approve`, { method: 'POST', admin: true })
      setBusy('')
      if (r.warnings?.length) setLog(r.warnings)
      toast(r.warnings?.length ? 'warn' : 'ok', `Đã tạo sản phẩm #${r.product_id} (${r.images} ảnh)${r.warnings?.length ? ` — ${r.warnings.length} ảnh lỗi` : ''}.`)
      setSaved(snap(d))
      router.push(`/admin/products/${r.product_id}`)
    } catch (e) {
      setBusy('')
      toast('warn', (e as Error).message)
      call<TbDraft>(`/api/admin/taobao/drafts/${id}`, { admin: true }).then((y) => { setD(y); setSaved(snap(y)) }).catch(() => {})
    }
  }

  if (err) return <Flash kind="warn">{err}</Flash>
  if (!d) return <Skeleton />
  const done = d.status === 'approved'
  const picked = d.images.filter((i) => i.pick).length + d.desc_images.filter((i) => i.pick).length
  const pv = d.variants.filter((v) => v.pick)
  const profit = d.price - d.cost_cny * d.rate

  return (
    <>
      <Link className="adm-back" href="/admin/taobao"><Icon n="back" />Nhập hàng Taobao</Link>
      <div className="adm-head" style={{ marginTop: 8 }}>
        <h1>Nháp #{d.id}</h1>
        <span className={`badge ${BADGE[d.status]}`} style={{ alignSelf: 'center' }}>{STATUS_LABEL[d.status]}</span>
        <span className="sub"><a href={d.source.url} target="_blank" rel="noopener noreferrer">{d.source.shop || 'Taobao'} <Icon n="ext" /></a></span>
      </div>
      {done && d.product_id && <Flash kind="ok">Nháp này đã được duyệt thành <Link href={`/admin/products/${d.product_id}`}><b>sản phẩm #{d.product_id}</b></Link>. Sửa tiếp ở trang sản phẩm.</Flash>}
      {d.status === 'error' && <Flash kind="warn">Dịch lỗi: {d.error} — bấm “Dịch lại bằng AI” hoặc tự sửa.</Flash>}
      {d.status === 'new' && <Flash kind="warn">Nháp chưa được dịch (tên, thông số vẫn là tiếng Trung). Bấm “Dịch bằng AI”.</Flash>}
      {imgN > 0 && <div className="callout" role="status"><span className="adm-spin" style={{ width: 14, height: 14, display: 'inline-block', verticalAlign: -2, marginRight: 8 }} />AI đang sửa chữ trong {imgN} ảnh… cứ để trang này mở, xong sẽ tự lưu.</div>}
      {busy && <div className="callout" role="status"><span className="adm-spin" style={{ width: 14, height: 14, display: 'inline-block', verticalAlign: -2, marginRight: 8 }} />{busy}
</div>}
      {log.length > 0 && <Flash kind="warn">Một số ảnh không tải được:<ul className="tb-log">{log.map((s, i) => <li key={i}>{s}</li>)}</ul></Flash>}

      <div className="edit-layout">
        <div className="edit-main">
          <form ref={form} className="card adm-form cols" onSubmit={(e) => { e.preventDefault(); save() }}>
            <h3 className="full">Nội dung tiếng Việt</h3>
            <label className="full">Tên sản phẩm<input type="text" required maxLength={200} value={d.name} onChange={(e) => set('name', e.target.value)} />
              <small className="help">Gốc: {d.cn.title}</small></label>
            <label>Đường dẫn (slug)<input type="text" required pattern="[a-z0-9-]+" value={d.slug} onChange={(e) => set('slug', e.target.value)} onBlur={(e) => set('slug', slugify(e.target.value || d.name))} /></label>
            <label>Biểu tượng<input type="text" maxLength={8} value={d.icon} onChange={(e) => set('icon', e.target.value)} /></label>
            <div className="rte-field full"><span className="rte-label">Mô tả ngắn</span><RichEditor label="Mô tả ngắn" rows={3} value={d.summary} onChange={(x) => set('summary', x)} /></div>
            <div className="rte-field full"><span className="rte-label">Mô tả chi tiết</span><RichEditor label="Mô tả chi tiết" rows={10} value={d.body} onChange={(x) => set('body', x)} /></div>
            <label className="full">Thông số — mỗi dòng: Nhãn | Giá trị<textarea rows={8} value={d.specs} onChange={(e) => set('specs', e.target.value)} /></label>
            {d.note && <p className="full hint">Ghi chú khi gửi: {d.note}</p>}
            <div className="full">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowCn((s) => !s)}>{showCn ? '−' : '+'} Bản gốc tiếng Trung</button>
              {showCn && (
                <div className="tb-cnbox">
                  <p><b>{d.cn.title}</b></p>
                  {d.cn.specs.length > 0 && <table><tbody>{d.cn.specs.map(([k, v], i) => <tr key={i}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>}
                  {d.cn.props.map((p) => <p key={p.name}><b>{p.name}:</b> {p.values.join(' · ')}</p>)}
                </div>
              )}
            </div>
          </form>

          <div className="card adm-form" style={{ marginTop: 18 }}>
            <h3>Ảnh <span className="muted">— đã chọn {picked}; ảnh đầu tiên được chọn là ảnh chính</span></h3>
            <AiBar list={d.images} conf={defs} busy={imgN > 0 || done} onRun={(t, m) => editImages('images', t, m)} />
            <ImgGrid list={d.images} onChange={(l) => set('images', l)} onMove={moveImg} busy={imgBusy} ai={!!defs?.image_ready && !done}
              onEdit={(im, m) => editImages('images', [im], m)} onRestore={(im) => restoreImg('images', im)} />
            {d.desc_images.length > 0 && <>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowDesc((s) => !s)}>{showDesc ? '−' : '+'} Ảnh trong phần mô tả ({d.desc_images.length}, thường có chữ Trung)</button>
              {showDesc && <>
                <AiBar list={d.desc_images} conf={defs} busy={imgN > 0 || done} onRun={(t, m) => editImages('desc_images', t, m)} />
                <ImgGrid list={d.desc_images} onChange={(l) => set('desc_images', l)} busy={imgBusy} ai={!!defs?.image_ready && !done}
                  onEdit={(im, m) => editImages('desc_images', [im], m)} onRestore={(im) => restoreImg('desc_images', im)} />
              </>}
            </>}
          </div>

          {d.variants.length > 0 && (
            <div className="card adm-form" style={{ marginTop: 18 }}>
              <h3>Phân loại <span className="muted">— chọn {pv.length}/{d.variants.length}</span></h3>
              <div className="tb-row3">
                <label>Tên phân loại 1<input type="text" value={d.opt1_name} onChange={(e) => set('opt1_name', e.target.value)} /></label>
                <label>Tên phân loại 2<input type="text" value={d.opt2_name} onChange={(e) => set('opt2_name', e.target.value)} /></label>
                <div className="form-actions" style={{ alignSelf: 'end' }}>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setD({ ...d, variants: d.variants.map((v) => ({ ...v, pick: !pv.length })) })}>{pv.length ? 'Bỏ chọn hết' : 'Chọn hết'}</button>
                </div>
              </div>
              <div className="tbl-wrap">
                <table className="adm-table tb-vars">
                  <thead><tr><th style={{ width: 1 }} /><th style={{ width: 48 }}>Ảnh</th><th>{d.opt1_name || 'Phân loại 1'}</th>{d.variants.some((v) => v.opt2_cn) && <th>{d.opt2_name || 'Phân loại 2'}</th>}<th>Giá nhập ¥</th><th>Giá bán đ</th><th>Tồn</th></tr></thead>
                  <tbody>
                    {d.variants.map((v, i) => (
                      <tr key={i} className={v.pick ? '' : 'off'}>
                        <td><input type="checkbox" checked={v.pick} onChange={(e) => setVar(i, { pick: e.target.checked })} aria-label={`Chọn phân loại ${i + 1}`} /></td>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <td>{v.image && <img className="adm-thumb" src={thumb(v.image, 80)} alt="" referrerPolicy="no-referrer" loading="lazy" />}</td>
                        <td><input type="text" value={v.opt1} onChange={(e) => setVar(i, { opt1: e.target.value })} title={v.opt1_cn} /></td>
                        {d.variants.some((y) => y.opt2_cn) && <td><input type="text" value={v.opt2} onChange={(e) => setVar(i, { opt2: e.target.value })} title={v.opt2_cn} /></td>}
                        <td><input type="number" step="0.01" min={0} value={v.cost_cny} onChange={(e) => setVarCost(i, Number(e.target.value))} /></td>
                        <td><input type="number" step={1000} min={0} value={v.price} onChange={(e) => setVar(i, { price: Number(e.target.value) })} /></td>
                        <td><input type="number" step={1} value={v.stock} onChange={(e) => setVar(i, { stock: Number(e.target.value) })} style={{ width: 70 }} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="hint">Rê chuột lên ô tên để xem bản gốc. Giá trị trùng nhau ở cột 1 sẽ thành một lựa chọn trên site.</p>
            </div>
          )}
        </div>

        <aside className="edit-side" aria-label="Giá và duyệt">
          <div className="card adm-form tb-side">
            <div className={`side-state${dirty ? ' dirty' : ''}`}>{dirty ? 'Có thay đổi chưa lưu' : 'Đã lưu nháp'}</div>
            {!done && <button className="btn btn-primary" disabled={!!busy} onClick={approve}><Icon n="box" />Duyệt & tạo sản phẩm</button>}
            <button className="btn" disabled={!!busy || !dirty} onClick={() => save()}><Icon n="save" />Lưu nháp <kbd>Ctrl S</kbd></button>
            {!done && <button className="btn btn-ghost" disabled={!!busy || d.status === 'translating'} onClick={translate}><Icon n="bot" />{d.status === 'new' ? 'Dịch bằng AI' : 'Dịch lại bằng AI'}</button>}
            {d.ai && <small className="muted">Dịch bởi {d.ai.model}{d.ai.tokens ? ` · ${d.ai.tokens.toLocaleString('vi-VN')} token` : ''}{d.ai.cost_usd ? ` · $${d.ai.cost_usd.toFixed(4)}` : ''}</small>}
          </div>

          <div className="card adm-form side-opts">
            <h3>Giá</h3>
            <label>Giá nhập (¥, thấp nhất)<input type="number" step="0.01" min={0} value={d.cost_cny} onChange={(e) => setRates({ cost_cny: Number(e.target.value) })} /></label>
            <div className="tb-row2">
              <label>Tỷ giá<input type="number" min={1} value={d.rate} onChange={(e) => setRates({ rate: Number(e.target.value) })} /></label>
              <label>Lãi %<input type="number" min={0} value={d.markup} onChange={(e) => setRates({ markup: Number(e.target.value) })} /></label>
            </div>
            <label>Phụ phí / sp (đ)<input type="number" min={0} step={1000} value={d.extra_vnd} onChange={(e) => setRates({ extra_vnd: Number(e.target.value) })} /></label>
            <small className="help">Sửa tỷ giá, lãi, phụ phí → giá bán{d.variants.length ? ' và giá từng phân loại' : ''} tự tính lại; sau đó vẫn sửa tay giá bán được.
              {defs && (defs.rate !== d.rate || defs.markup !== d.markup || defs.extra_vnd !== d.extra_vnd) && <>{' '}Mặc định: {defs.rate.toLocaleString('vi-VN')} đ/¥, lãi {defs.markup}% —{' '}
                <button type="button" className="linkish" onClick={() => setRates({ rate: defs.rate, markup: defs.markup, extra_vnd: defs.extra_vnd })}>dùng mặc định</button></>}
              {' '}<Link href="/admin/settings#taobao">Đổi mặc định</Link></small>
            <label>Giá bán (đ)<input type="number" min={0} step={1000} value={d.price} onChange={(e) => set('price', Number(e.target.value))} />
              <small className="help">Vốn ≈ {formatVnd(d.cost_cny * d.rate)} · lãi ≈ {formatVnd(profit)}</small></label>
            <label>Giá gạch ngang (đ)<input type="number" min={0} step={1000} value={d.compare_price} onChange={(e) => set('compare_price', Number(e.target.value))} /></label>
          </div>

          <div className="card adm-form side-opts">
            <h3>Khi tạo sản phẩm</h3>
            <label>Danh mục
              <select value={d.category_id} onChange={(e) => set('category_id', e.target.value)}>
                {!cats.some((c) => c.value === '') && <option value="">— Chưa chọn —</option>}
                {cats.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </label>
            <label>Tồn kho<input type="number" value={d.stock} onChange={(e) => set('stock', Number(e.target.value))} /></label>
            <label className="check"><input type="checkbox" checked={!!d.track_stock} onChange={(e) => set('track_stock', e.target.checked ? 1 : 0)} /> Theo dõi tồn kho</label>
            <label>Cân nặng (gram)<input type="number" min={0} value={d.weight} onChange={(e) => set('weight', Number(e.target.value))} /></label>
            <label className="check"><input type="checkbox" checked={!!d.visible} onChange={(e) => set('visible', e.target.checked ? 1 : 0)} /> Hiện ngay trên site</label>
            <small className="help">Bỏ chọn = tạo sản phẩm ẩn, bạn kiểm tra lại ở trang sản phẩm rồi mới bật Hiện. Hàng order không có sẵn: tắt “Theo dõi tồn kho”.</small>
          </div>
        </aside>
      </div>
    </>
  )
}

/* Thanh "sửa chữ trong ảnh" cho các ảnh đang chọn. */
function AiBar({ list, conf, busy, onRun }: { list: TbImage[]; conf: Conf | null; busy: boolean; onRun: (t: TbImage[], m: ImgMode) => void }) {
  const picked = list.filter((i) => i.pick)
  if (!conf) return null
  if (!conf.image_ready) return <p className="tb-aibar muted">Muốn dịch hoặc xoá chữ Trung trong ảnh: chọn <b>model sửa ảnh</b> ở <Link href="/admin/tro-ly-ai#models">Trợ lý AI → Model theo chức năng</Link>.</p>
  return (
    <div className="tb-aibar">
      <span>Chữ Trung trong <b>{picked.length}</b> ảnh đã chọn:</span>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy || !picked.length} onClick={() => onRun(picked, 'translate')}>文 → Việt · Dịch chữ</button>
      <button type="button" className="btn btn-ghost btn-sm" disabled={busy || !picked.length} onClick={() => onRun(picked, 'remove')}><Icon n="x" />Xoá chữ</button>
      <small className="muted">Model: {conf.image_model}</small>
    </div>
  )
}

function ImgGrid({ list, onChange, onMove, busy, ai, onEdit, onRestore }: {
  list: TbImage[]; onChange: (l: TbImage[]) => void; onMove?: (i: number, to: number) => void
  busy: Record<string, ImgMode>; ai: boolean; onEdit: (im: TbImage, m: ImgMode) => void; onRestore: (im: TbImage) => void
}) {
  const first = list.findIndex((i) => i.pick)
  return (
    <div className="media-grid tb-imgs">
      {list.map((im, i) => {
        const b = busy[im.url]
        return (
          <figure key={im.url} className={`${i === first && onMove ? 'main' : ''}${im.pick ? '' : ' off'}`}>
            <label>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumb(im.url, 300)} alt="" referrerPolicy="no-referrer" loading="lazy" />
              <input type="checkbox" checked={im.pick} onChange={(e) => onChange(list.map((x, k) => (k === i ? { ...x, pick: e.target.checked } : x)))} aria-label={`Chọn ảnh ${i + 1}`} />
            </label>
            {i === first && onMove && <span className="tag-main">Ảnh chính</span>}
            {im.orig && !b && <span className="tb-ai-tag" title="Ảnh đã được AI sửa chữ">AI</span>}
            {b && <div className="tb-img-busy"><span className="adm-spin" />{b === 'translate' ? 'Đang dịch chữ…' : 'Đang xoá chữ…'}</div>}
            <div className="tb-imgbar">
              {onMove && <>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMove(i, i - 1)} disabled={i === 0} aria-label="Lên trước">←</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMove(i, 0)} disabled={i === 0} title="Đưa lên đầu (làm ảnh chính)">★</button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => onMove(i, i + 1)} disabled={i === list.length - 1} aria-label="Ra sau">→</button>
              </>}
              <a className="btn btn-ghost btn-sm" href={im.url} target="_blank" rel="noopener noreferrer" aria-label="Xem ảnh lớn"><Icon n="ext" /></a>
            </div>
            {ai && (
              <div className="tb-imgbar tb-imgai">
                <button type="button" className="btn btn-ghost btn-sm" disabled={!!b} onClick={() => onEdit(im, 'translate')} title="Dịch chữ Trung trong ảnh sang tiếng Việt">Dịch chữ</button>
                <button type="button" className="btn btn-ghost btn-sm" disabled={!!b} onClick={() => onEdit(im, 'remove')} title="Xoá chữ Trung trong ảnh">Xoá chữ</button>
                {im.orig && <button type="button" className="btn btn-ghost btn-sm" disabled={!!b} onClick={() => onRestore(im)} title="Trả về ảnh gốc Taobao"><Icon n="undo" /></button>}
              </div>
            )}
          </figure>
        )
      })}
    </div>
  )
}
