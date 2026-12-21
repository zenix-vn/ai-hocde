'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, useUi } from './ui'

interface MFile { url: string; thumb: string; folder: string; size: number; time: number; uses: string[]; inside: boolean }
interface MVar { id: number; name: string; opt1: string; opt2: string; image: string }
interface State { slug: string; folder: string; image: string; gallery: string[]; opt1_name: string; opt2_name: string; variants: MVar[]; files: MFile[]; outside: number }
interface Result { name: string; url?: string; as?: string; error?: string; saved?: number }

const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`)

/**
 * Ảnh sản phẩm: kéo thả nhiều ảnh, server tự tối ưu và xếp vào /uploads/sp/<sản phẩm>/[<phân loại>/].
 * "Tự nhận theo tên file": den.jpg, xanh-ngoc-trong-suot.png… → gán cho phân loại có giá trị đó; còn lại vào thư viện.
 * Mọi thay đổi (ảnh chính, thứ tự, gán phân loại) lưu ngay — không phụ thuộc nút Lưu của form chính.
 */
export function MediaPanel({ id }: { id: number }) {
  const { toast, confirm } = useUi()
  const [st, setSt] = useState<State | null>(null)
  const [target, setTarget] = useState('auto')
  const [busy, setBusy] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [over, setOver] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const base = `/api/admin/products/${id}/media`

  const load = useCallback(() => {
    call<State>(base, { admin: true }).then(setSt).catch((e) => toast('warn', e.message))
  }, [base, toast])
  useEffect(load, [load])

  async function upload(files: FileList | File[], tgt = target) {
    const list = Array.from(files).filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif)$/i.test(f.name))
    if (!list.length) { toast('warn', 'Chỉ nhận file ảnh (jpg, png, webp, gif).'); return }
    const fd = new FormData()
    fd.set('target', tgt)
    for (const f of list) fd.append('files', f)
    setBusy(`Đang tải và tối ưu ${list.length} ảnh…`)
    try {
      const r = await call<{ results: Result[]; state: State }>(base, { method: 'POST', body: fd, admin: true })
      setSt(r.state); setResults(r.results)
      const ok = r.results.filter((x) => !x.error).length
      toast(ok === r.results.length ? 'ok' : 'warn', `Đã tải ${ok}/${r.results.length} ảnh.`)
    } catch (ex) { toast('warn', (ex as Error).message) }
    setBusy('')
    if (input.current) input.current.value = ''
  }

  async function put(next: { image?: string; gallery?: string[]; variants?: Record<string, string> }, msg: string) {
    if (!st) return
    try {
      const body = { image: next.image ?? st.image, gallery: next.gallery ?? st.gallery, variants: next.variants ?? {} }
      setSt(await call<State>(base, { method: 'PUT', json: body, admin: true }))
      toast('ok', msg)
    } catch (ex) { toast('warn', (ex as Error).message) }
  }

  async function remove(f: MFile) {
    const inUse = f.uses.length > 0
    if (!(await confirm({ title: 'Xoá ảnh này?', text: inUse ? 'Ảnh đang được dùng — sẽ gỡ khỏi sản phẩm/phân loại rồi xoá file.' : 'File sẽ bị xoá khỏi máy chủ.', ok: 'Xoá', danger: true }))) return
    try {
      const r = await call<{ deleted: boolean; state: State }>(base, { method: 'DELETE', json: { url: f.url }, admin: true })
      setSt(r.state)
      toast('ok', r.deleted ? 'Đã xoá ảnh.' : 'Đã gỡ khỏi sản phẩm (file vẫn giữ vì nằm ngoài thư mục hoặc đang được dùng ở chỗ khác).')
    } catch (ex) { toast('warn', (ex as Error).message) }
  }

  async function tidy() {
    setBusy('Đang gom và tối ưu ảnh cũ…')
    try {
      const r = await call<{ moved: number; kept: number; saved: number; state: State }>(`${base}/tidy`, { method: 'POST', admin: true })
      setSt(r.state)
      toast('ok', `Đã gom ${r.moved} ảnh vào thư mục sản phẩm${r.saved > 0 ? `, giảm ${kb(r.saved)}` : ''}${r.kept ? ` (${r.kept} file cũ giữ lại vì còn dùng ở chỗ khác)` : ''}.`)
    } catch (ex) { toast('warn', (ex as Error).message) }
    setBusy('')
  }

  if (!st) return <div className="card adm-form" id="anh" style={{ marginTop: 18 }}><h3>Ảnh sản phẩm</h3><p className="muted">Đang tải…</p></div>

  const byUrl = new Map(st.files.map((f) => [f.url, f]))
  const thumb = (u: string) => byUrl.get(u)?.thumb ?? u
  const strip = [st.image, ...st.gallery].filter(Boolean)
  const unused = st.files.filter((f) => f.uses.length === 0)
  const move = (i: number, d: number) => { // i, i+d là vị trí trong strip (0 = ảnh chính)
    const s = [...strip];[s[i], s[i + d]] = [s[i + d], s[i]]
    put({ image: s[0], gallery: s.slice(1) }, 'Đã đổi thứ tự ảnh.')
  }
  const setVar = (vid: number, url: string) => put({ variants: { [vid]: url } }, url ? 'Đã gán ảnh cho phân loại.' : 'Đã bỏ ảnh của phân loại.')
  const varOpts = st.variants.map((v) => <option key={v.id} value={`v:${v.id}`}>Phân loại: {v.name}</option>)

  return (
    <div className="card adm-form media" id="anh" style={{ marginTop: 18 }}>
      <div className="media-h">
        <h3>Ảnh sản phẩm</h3>
        <code title="Thư mục lưu ảnh của sản phẩm này">{st.folder}</code>
      </div>

      <div className={`drop${over ? ' over' : ''}${busy ? ' busy' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) upload(e.dataTransfer.files) }}
        onClick={() => !busy && input.current?.click()} role="button" tabIndex={0}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click() } }}>
        <input ref={input} type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => e.target.files && upload(e.target.files)} />
        <b>{busy || 'Kéo thả ảnh vào đây hoặc bấm để chọn'}</b>
        <small>Nhiều ảnh một lần · jpg, png, webp, gif ≤ 20 MB · tự xoay đúng chiều, thu về 1600px, nén nhẹ, tạo ảnh nhỏ cho thẻ sản phẩm</small>
      </div>
      <div className="media-target">
        <label>Ảnh tải lên dùng cho
          <select value={target} onChange={(e) => setTarget(e.target.value)}>
            <option value="auto">Tự nhận theo tên file{st.variants.length ? ' (khuyên dùng)' : ''}</option>
            <option value="main">Ảnh chính</option>
            <option value="gallery">Thư viện ảnh</option>
            {varOpts}
          </select>
        </label>
        {target === 'auto' && st.variants.length > 0 && (
          <p className="muted small">Đặt tên file theo phân loại để tự xếp, ví dụ{' '}
            {[...new Set(st.variants.map((v) => v.opt1))].slice(0, 3).map((o, i) => <span key={o}>{i > 0 && ', '}<code>{slugName(o)}.jpg</code></span>)}.
            Tên không khớp phân loại nào → vào thư viện ảnh.</p>
        )}
      </div>

      {results.length > 0 && (
        <ul className="media-results">
          {results.map((r, i) => (
            <li key={i} className={r.error ? 'err' : ''}>
              <span>{r.name}</span>
              <b>{r.error ?? r.as}</b>
              {!!r.saved && r.saved > 0 && <small>−{kb(r.saved)}</small>}
            </li>
          ))}
          <li className="media-results-x"><button type="button" className="linkbtn" onClick={() => setResults([])}>Ẩn</button></li>
        </ul>
      )}

      {st.outside > 0 && (
        <div className="media-tidy">
          <span><b>{st.outside} ảnh</b> đang dùng nằm ngoài thư mục sản phẩm (tải lên trước đây, chưa tối ưu).</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={tidy}>Gom vào thư mục &amp; tối ưu</button>
        </div>
      )}

      <h4>Ảnh chính &amp; thư viện <small className="muted">— ảnh đầu tiên là ảnh chính</small></h4>
      {strip.length === 0 ? <p className="muted">Chưa có ảnh.</p> : (
        <div className="media-grid">
          {strip.map((u, i) => {
            const f = byUrl.get(u)
            return (
              <figure key={u} className={i === 0 ? 'main' : ''}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <a href={u} target="_blank" rel="noopener"><img src={thumb(u)} alt="" loading="lazy" /></a>
                {i === 0 && <span className="tag-main">Ảnh chính</span>}
                <figcaption>
                  <span className="media-meta">{f?.folder ? `${f.folder}/` : ''}{f?.size ? kb(f.size) : ''}</span>
                  <span className="media-acts">
                    <button type="button" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên trước">←</button>
                    <button type="button" disabled={i === strip.length - 1} onClick={() => move(i, 1)} aria-label="Ra sau">→</button>
                    {i > 0 && <button type="button" onClick={() => put({ image: u, gallery: strip.filter((x) => x !== u) }, 'Đã đặt làm ảnh chính.')}>Đặt chính</button>}
                    <button type="button" onClick={() => put(i === 0 ? { image: strip[1] ?? '', gallery: strip.slice(2) } : { gallery: st.gallery.filter((x) => x !== u) }, 'Đã gỡ khỏi thư viện (ảnh vẫn ở mục “Chưa dùng”).')}>Gỡ</button>
                    <button type="button" className="danger" onClick={() => f && remove(f)} aria-label="Xoá file"><Icon n="trash" /></button>
                  </span>
                </figcaption>
              </figure>
            )
          })}
        </div>
      )}

      {st.variants.length > 0 && <>
        <h4>Ảnh theo phân loại <small className="muted">— khách chọn phân loại thì ảnh lớn đổi theo</small></h4>
        <div className="media-vars">
          {st.variants.map((v) => (
            <div key={v.id} className="mv">
              <span className="mv-img">{v.image
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={thumb(v.image)} alt="" loading="lazy" /> : <span className="muted small">Chưa có</span>}</span>
              <b>{v.name}</b>
              <select aria-label={`Ảnh cho ${v.name}`} value={v.image} onChange={(e) => setVar(v.id, e.target.value)}>
                <option value="">— Không có ảnh riêng —</option>
                {st.files.map((f) => <option key={f.url} value={f.url}>{f.folder ? `${f.folder}/` : ''}{f.url.split('/').pop()}</option>)}
              </select>
              <label className="btn btn-ghost btn-sm mv-up">Tải ảnh
                <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => e.target.files && upload(e.target.files, `v:${v.id}`)} />
              </label>
            </div>
          ))}
        </div>
      </>}

      {unused.length > 0 && <>
        <h4>Ảnh chưa dùng <small className="muted">— trong thư mục sản phẩm nhưng chưa gắn vào đâu</small></h4>
        <div className="media-grid">
          {unused.map((f) => (
            <figure key={f.url}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <a href={f.url} target="_blank" rel="noopener"><img src={f.thumb} alt="" loading="lazy" /></a>
              <figcaption>
                <span className="media-meta">{f.folder ? `${f.folder}/` : ''}{kb(f.size)}</span>
                <span className="media-acts">
                  <button type="button" onClick={() => put(st.image ? { gallery: [...st.gallery, f.url] } : { image: f.url }, 'Đã thêm vào thư viện.')}>+ Thư viện</button>
                  {st.variants.length > 0 && (
                    <select aria-label="Dùng cho phân loại" value="" onChange={(e) => e.target.value && setVar(Number(e.target.value), f.url)}>
                      <option value="">Cho phân loại…</option>
                      {st.variants.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
                    </select>
                  )}
                  <button type="button" className="danger" onClick={() => remove(f)} aria-label="Xoá file"><Icon n="trash" /></button>
                </span>
              </figcaption>
            </figure>
          ))}
        </div>
      </>}
    </div>
  )
}

function slugName(s: string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}
