'use client'

import { useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { thumbOf } from '@/lib/img'
import { lines, toMedia, ytId, ytThumb } from '@/lib/video'
import { RichEditor, StepsEditor } from './RichEditor'

export interface Field {
  name: string
  label: string
  type: 'text' | 'textarea' | 'html' | 'rich' | 'steps' | 'number' | 'date' | 'checkbox' | 'select' | 'products' | 'image' | 'video' | 'media'
  help?: string
  required?: boolean
  pattern?: string
  rows?: number
  options?: { value: string; label: string }[]
  nullable?: boolean
  pick?: string // chữ trên ô chọn của kiểu 'products', vd "linh kiện"
}
export type Values = Record<string, unknown>

/** `form`: id của <form> mà ô này thuộc về khi nằm ngoài nó (cột “Tuỳ chọn nhanh”). */
export function FieldInput({ f, value, onChange, form }: { f: Field; value: unknown; onChange: (v: unknown) => void; form?: string }) {
  const help = f.help ? <small className="help">{f.help}</small> : null
  const v = value ?? ''
  if (f.type === 'checkbox')
    return (
      <label className="check">
        <input type="checkbox" form={form} checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} /> {f.label}
        {help && <> — {help}</>}
      </label>
    )
  if (f.type === 'products') return <ProductPicker f={f} value={String(v)} onChange={onChange} form={form} help={help} />
  if (f.type === 'image') return <ImageField f={f} value={String(v)} onChange={onChange} form={form} help={help} />
  if (f.type === 'video') return <VideoField f={f} value={String(v)} onChange={onChange} form={form} help={help} />
  if (f.type === 'media') return <MediaField f={f} value={String(v)} onChange={onChange} help={help} />
  if (f.type === 'html') return <HtmlField f={f} value={String(v)} onChange={onChange} form={form} help={help} />
  if (f.type === 'select')
    return (
      <label>{f.label}
        <select form={form} value={String(v)} onChange={(e) => onChange(e.target.value)}>
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {help}
      </label>
    )
  if (f.type === 'rich' || f.type === 'steps')
    // không dùng <label>: bấm vào nhãn sẽ kích hoạt nút đầu tiên của thanh công cụ
    return (
      <div className="rte-field">
        <span className="rte-label">{f.label}</span>
        {f.type === 'steps'
          ? <StepsEditor value={String(v)} onChange={onChange} />
          : <RichEditor label={f.label} rows={f.rows ?? 4} value={String(v)} onChange={onChange} />}
        {help}
      </div>
    )
  if (f.type === 'textarea')
    return (
      <label>{f.label}
        <textarea form={form} rows={f.rows ?? 3} value={String(v)} onChange={(e) => onChange(e.target.value)} />
        {help}
      </label>
    )
  return (
    <label>{f.label}
      <input form={form} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} required={f.required} value={String(v)} onChange={(e) => onChange(e.target.value)} />
      {help}
    </label>
  )
}

/** Chọn nhiều sản phẩm (lưu dạng "slug-a,slug-b"), giữ thứ tự chọn; mũi tên để đổi thứ tự hiển thị. */
function ProductPicker({ f, value, onChange, form, help }: { f: Field; value: string; onChange: (v: unknown) => void; form?: string; help: React.ReactNode }) {
  const picked = value.split(',').map((x) => x.trim()).filter(Boolean)
  const name = (slug: string) => f.options?.find((o) => o.value === slug)?.label ?? `${slug} (không tìm thấy)`
  const set = (list: string[]) => onChange(list.join(','))
  const move = (i: number, d: number) => { const l = [...picked]; [l[i], l[i + d]] = [l[i + d], l[i]]; set(l) }
  const rest = (f.options ?? []).filter((o) => !picked.includes(o.value))
  return (
    <div className="pick-field">
      <span className="pick-label">{f.label}</span>
      {picked.length > 0 && (
        <ol className="pick-list">
          {picked.map((s, i) => (
            <li key={s}>
              <span>{name(s)} <small className="muted">{s}</small></span>
              <button type="button" className="linkbtn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên">↑</button>
              <button type="button" className="linkbtn" disabled={i === picked.length - 1} onClick={() => move(i, 1)} aria-label="Xuống">↓</button>
              <button type="button" className="linkbtn danger" onClick={() => set(picked.filter((x) => x !== s))} aria-label={`Bỏ ${name(s)}`}>Bỏ</button>
            </li>
          ))}
        </ol>
      )}
      <select form={form} value="" aria-label={`Thêm vào “${f.label}”`} onChange={(e) => e.target.value && set([...picked, e.target.value])}>
        <option value="">+ Thêm {f.pick ?? 'sản phẩm'}…</option>
        {rest.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {help}
    </div>
  )
}

/** Ô ảnh: dán đường dẫn hoặc tải ảnh lên (/api/admin/uploads → /uploads/…), có xem trước. */
function ImageField({ f, value, onChange, form, help }: { f: Field; value: string; onChange: (v: unknown) => void; form?: string; help: React.ReactNode }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  async function up(file: File | undefined) {
    if (!file) return
    const fd = new FormData()
    fd.set('file', file)
    setBusy(true); setErr('')
    try { onChange((await call<{ url: string }>('/api/admin/uploads', { method: 'POST', body: fd, admin: true })).url) }
    catch (e) { setErr((e as Error).message) }
    finally { setBusy(false); if (input.current) input.current.value = '' }
  }
  return (
    <div className="img-field">
      <label>{f.label}
        <input form={form} type="text" value={value} placeholder="/uploads/… hoặc https://…" onChange={(e) => onChange(e.target.value)} />
      </label>
      <div className="img-field-row">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value && <img src={value} alt="" />}
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Đang tải…' : value ? 'Đổi ảnh' : 'Tải ảnh lên'}</button>
        {value && <button type="button" className="linkbtn danger" onClick={() => onChange('')}>Bỏ ảnh</button>}
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => up(e.target.files?.[0])} />
      </div>
      {err && <small className="err">{err}</small>}
      {help}
    </div>
  )
}

/** Ô video: dán link YouTube bất kỳ dạng, xem trước ảnh bìa; server lưu về https://youtu.be/<id>. */
function VideoField({ f, value, onChange, form, help }: { f: Field; value: string; onChange: (v: unknown) => void; form?: string; help: React.ReactNode }) {
  const id = ytId(value)
  return (
    <div className="img-field vid-field">
      <label>{f.label}
        <input form={form} type="url" inputMode="url" value={value} placeholder="https://www.youtube.com/watch?v=… hoặc https://youtu.be/…" onChange={(e) => onChange(e.target.value)} />
      </label>
      {value.trim() !== '' && (
        <div className="img-field-row">
          {id
            // eslint-disable-next-line @next/next/no-img-element
            ? <><a href={`https://youtu.be/${id}`} target="_blank" rel="noopener" className="vid-thumb"><img src={ytThumb(id, false)} alt="" /><span>▶</span></a><small className="muted">Mã video: <code>{id}</code></small></>
            : <small className="err">Không nhận ra link YouTube.</small>}
          <button type="button" className="linkbtn danger" onClick={() => onChange('')}>Bỏ video</button>
        </div>
      )}
      {help}
    </div>
  )
}

/**
 * Ảnh / video đại diện (lưu dạng nhiều dòng: URL ảnh hoặc link YouTube; dòng đầu là chính).
 * Tải ảnh lên qua /api/admin/uploads, thêm video bằng link; đổi thứ tự, đặt chính, gỡ.
 */
function MediaField({ f, value, onChange, help }: { f: Field; value: string; onChange: (v: unknown) => void; help: React.ReactNode }) {
  const items = toMedia(lines(value))
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [link, setLink] = useState('')
  const set = (us: string[]) => onChange(us.join('\n'))
  const us = items.map((m) => m.u)
  const move = (i: number, d: number) => { const l = [...us]; [l[i], l[i + d]] = [l[i + d], l[i]]; set(l) }
  async function up(files: FileList | null) {
    if (!files?.length) return
    setBusy(true); setErr('')
    const out: string[] = []
    for (const file of Array.from(files)) {
      const fd = new FormData()
      fd.set('file', file)
      try { out.push((await call<{ url: string }>('/api/admin/uploads', { method: 'POST', body: fd, admin: true })).url) }
      catch (e) { setErr((e as Error).message) }
    }
    if (out.length) set([...us, ...out])
    setBusy(false); if (input.current) input.current.value = ''
  }
  function addLink() {
    const id = ytId(link)
    if (!id) { setErr('Không nhận ra link YouTube.'); return }
    setErr(''); setLink('')
    set([...us, `https://youtu.be/${id}`])
  }
  return (
    <div className="pick-field media-field">
      <span className="pick-label">{f.label}</span>
      {items.length > 0 && (
        <div className="mf-grid">
          {items.map((m, i) => (
            <figure key={m.u} className={i === 0 ? 'main' : ''}>
              <a href={m.k === 'yt' ? `https://youtu.be/${m.id}` : m.u} target="_blank" rel="noopener">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.k === 'yt' ? ytThumb(m.id, false) : thumbOf(m.u)} alt="" loading="lazy" />
                {m.k === 'yt' && <span className="mf-play">▶</span>}
              </a>
              <span className="mf-tag">{i === 0 ? (m.k === 'yt' ? 'Video chính' : 'Ảnh chính') : m.k === 'yt' ? 'Video' : 'Ảnh'}</span>
              <figcaption>
                <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên trước">←</button>
                <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} aria-label="Ra sau">→</button>
                {i > 0 && <button type="button" onClick={() => set([m.u, ...us.filter((x) => x !== m.u)])}>Đặt chính</button>}
                <button type="button" className="danger" onClick={() => set(us.filter((x) => x !== m.u))}>Gỡ</button>
              </figcaption>
            </figure>
          ))}
        </div>
      )}
      <div className="mf-add">
        <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Đang tải…' : '+ Tải ảnh lên'}</button>
        <input ref={input} type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => up(e.target.files)} />
        <input type="url" inputMode="url" value={link} placeholder="Dán link YouTube…" aria-label="Link video YouTube"
          onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink() } }} />
        <button type="button" className="btn btn-ghost btn-sm" disabled={!link.trim()} onClick={addLink}>+ Thêm video</button>
      </div>
      {err && <small className="err">{err}</small>}
      {help}
    </div>
  )
}

/** Ô HTML + nút chèn video YouTube tại vị trí con trỏ (đoạn <p>link</p> tự thành khung video ở trang khách). */
function HtmlField({ f, value, onChange, form, help }: { f: Field; value: string; onChange: (v: unknown) => void; form?: string; help: React.ReactNode }) {
  const ta = useRef<HTMLTextAreaElement>(null)
  const [open, setOpen] = useState(false)
  const [link, setLink] = useState('')
  const id = ytId(link)
  function insert() {
    if (!id) return
    const el = ta.current
    const at = el ? el.selectionStart : value.length
    const snippet = `\n<p>https://youtu.be/${id}</p>\n`
    onChange(value.slice(0, at) + snippet + value.slice(at))
    setLink(''); setOpen(false)
    requestAnimationFrame(() => { if (el) { el.focus(); el.selectionStart = el.selectionEnd = at + snippet.length } })
  }
  return (
    <div className="html-field">
      <div className="html-field-h">
        <span>{f.label}</span>
        {(f.rows ?? 6) >= 6 && <button type="button" className="linkbtn" onClick={() => setOpen((o) => !o)} aria-expanded={open}>▶ Chèn video YouTube</button>}
      </div>
      {open && (
        <div className="mf-add">
          <input type="url" inputMode="url" autoFocus value={link} placeholder="Dán link YouTube rồi bấm Chèn" aria-label="Link video YouTube"
            onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); insert() } if (e.key === 'Escape') setOpen(false) }} />
          <button type="button" className="btn btn-ghost btn-sm" disabled={!id} onClick={insert}>Chèn tại con trỏ</button>
          {link.trim() !== '' && !id && <small className="err">Không nhận ra link YouTube.</small>}
        </div>
      )}
      <textarea ref={ta} form={form} aria-label={f.label} className="code" rows={f.rows ?? 6} value={value} onChange={(e) => onChange(e.target.value)} />
      {help}
    </div>
  )
}
