'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import { call, purgeSite } from '@/lib/client-api'
import { thumbOf } from '@/lib/img'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

/*
 * Branding Studio: chỉnh khung thương hiệu tự ghép vào ảnh chính của sản phẩm (server/branding.go).
 * Khung bên trái là ảnh thật do server ghép theo thiết lập đang chỉnh, chưa lưu. Cách canh từng sản phẩm lưu ngay.
 */

interface Config { dark: string; accent: string; tagline: string; topics: boolean; note: string }
type Mode = '' | 'cover' | 'off'
interface Item { id: number; name: string; image: string; visible: number; featured: number; mode: Mode; url: string; err: string; pending: boolean }
interface State { on: boolean; page: boolean; rec: boolean; config: Config; defaults: Config; items: Item[]; pending: number }
interface Draft { on: boolean; page: boolean; rec: boolean; config: Config }

const PRESETS: { name: string; dark: string; accent: string }[] = [
  { name: 'Xanh lá', dark: '#0b4a2c', accent: '#7ed321' },
  { name: 'Xanh dương', dark: '#0b2f5c', accent: '#29b6f6' },
  { name: 'Cam', dark: '#4a1d0b', accent: '#ff9f1c' },
  { name: 'Đen vàng', dark: '#14181f', accent: '#f5c518' },
]
const MODES: [Mode, string][] = [['', 'Tự canh'], ['cover', 'Phủ kín khung'], ['off', 'Không dùng khung']]
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export default function Branding() {
  const { toast } = useUi()
  const [st, setSt] = useState<State | null>(null)
  const [d, setD] = useState<Draft | null>(null)
  const [err, setErr] = useState('')
  const [pid, setPid] = useState(0)
  const [busy, setBusy] = useState(false)
  const [q, setQ] = useState('')
  const [pv, setPv] = useState('')
  const [pvErr, setPvErr] = useState('')
  const [pvBusy, setPvBusy] = useState(false)
  const url = useRef('')

  const load = useCallback(() => call<State>('/api/admin/branding', { admin: true }).then((s) => {
    setSt(s); setErr('')
    setD((old) => old ?? { on: s.on, page: s.page, rec: s.rec, config: s.config })
    setPid((old) => old || s.items[0]?.id || 0)
  }).catch((e) => setErr((e as Error).message)), [])
  useEffect(() => { load() }, [load])

  // Server đang ghép: hỏi lại mỗi 2 giây; xong thì xoá cache để trang khách thấy ảnh mới ngay.
  const pending = st?.pending ?? 0
  const was = useRef(0)
  useEffect(() => {
    if (was.current > 0 && pending === 0) purgeSite()
    was.current = pending
    if (!pending) return
    const t = setInterval(load, 2000)
    return () => clearInterval(t)
  }, [pending, load])

  const item = st?.items.find((x) => x.id === pid)
  const cfgKey = d ? JSON.stringify(d.config) : ''
  const mode = item?.mode === 'off' ? '' : item?.mode ?? ''
  useEffect(() => {
    if (!pid || !cfgKey) return
    const ac = new AbortController()
    const t = setTimeout(async () => {
      setPvBusy(true)
      try {
        const r = await fetch('/api/admin/branding/preview', { method: 'POST', signal: ac.signal, credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'aihd' }, body: JSON.stringify({ product: pid, mode, config: JSON.parse(cfgKey) }) })
        if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? `Lỗi ${r.status}`)
        const next = URL.createObjectURL(await r.blob())
        if (url.current) URL.revokeObjectURL(url.current)
        url.current = next
        setPv(next); setPvErr('')
      } catch (e) {
        if (ac.signal.aborted) return
        setPvErr((e as Error).message)
      }
      setPvBusy(false)
    }, 300)
    return () => { clearTimeout(t); ac.abort() }
  }, [pid, mode, cfgKey])
  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current) }, [])

  if (err && !st) return <Flash kind="warn">{err}</Flash>
  if (!st || !d) return <><div className="adm-head"><h1>Branding Studio</h1></div><Skeleton /></>

  const set = (c: Partial<Config>) => setD({ ...d, config: { ...d.config, ...c } })
  const dirty = JSON.stringify([d.on, d.page, d.rec, d.config]) !== JSON.stringify([st.on, st.page, st.rec, st.config])
  const use = st.items.filter((x) => x.mode !== 'off')
  const done = use.length - st.pending

  async function save() {
    setBusy(true)
    try {
      const s = await call<State>('/api/admin/branding', { method: 'PUT', json: d, admin: true })
      setSt(s); setD({ on: s.on, page: s.page, rec: s.rec, config: s.config })
      toast('ok', !s.on ? 'Đã tắt khung, trang khách dùng lại ảnh gốc.' : s.pending ? `Đã lưu, đang ghép lại ${s.pending} ảnh.` : 'Đã lưu.')
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy(false)
  }
  async function setMode(x: Item, m: Mode) {
    try { setSt(await call<State>(`/api/admin/branding/products/${x.id}`, { method: 'PUT', json: { mode: m }, admin: true })); setPid(x.id) }
    catch (e) { toast('warn', (e as Error).message) }
  }
  async function rebuild() {
    try { const s = await call<State>('/api/admin/branding/rebuild', { method: 'POST', admin: true }); setSt(s); toast('ok', `Đang ghép lại ${s.pending} ảnh.`) }
    catch (e) { toast('warn', (e as Error).message) }
  }

  const s = fold(q.trim())
  const shown = st.items.filter((x) => !s || fold(x.name).includes(s))

  return (
    <>
      <div className="adm-head">
        <h1>Branding Studio</h1>
        <span className="sp" />
        {dirty && <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setD({ on: st.on, page: st.page, rec: st.rec, config: st.config })}><Icon n="undo" />Hoàn tác</button>}
        <button type="button" className="btn btn-primary" disabled={!dirty || busy} onClick={save}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu và áp dụng'}</button>
      </div>
      <p className="muted br-lead">Tự ghép khung thương hiệu vào ảnh chính của mọi sản phẩm, kể cả sản phẩm thêm sau này. Ảnh gốc giữ nguyên: Google, Shopee và khung xem ảnh lớn vẫn dùng ảnh gốc.</p>

      <div className="br-top">
        <section className="card br-pv">
          <div className={`br-img${pvBusy ? ' busy' : ''}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {pv && !pvErr ? <img src={pv} alt={`Xem thử khung: ${item?.name ?? ''}`} /> : <span className="muted">{pvErr || 'Đang ghép…'}</span>}
          </div>
          <label>Xem thử với
            <select value={pid} onChange={(e) => setPid(Number(e.target.value))}>{st.items.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
          </label>
        </section>

        <section className="card br-set">
          <label className="br-check"><input type="checkbox" checked={d.on} onChange={(e) => setD({ ...d, on: e.target.checked })} /><span><b>Tự động thêm khung</b><small>Dùng ở thẻ sản phẩm và ảnh khi chia sẻ link.</small></span></label>
          <label className="br-check"><input type="checkbox" checked={d.page} disabled={!d.on} onChange={(e) => setD({ ...d, page: e.target.checked })} /><span><b>Dùng cả ở trang chi tiết sản phẩm</b><small>Ô ảnh lớn hiện ảnh có khung, bấm vào vẫn xem ảnh gốc.</small></span></label>
          <label className="br-check"><input type="checkbox" checked={d.rec} disabled={!d.on} onChange={(e) => setD({ ...d, rec: e.target.checked })} /><span><b>Dùng cả ở “Dành cho bạn” và “Bạn đã xem”</b><small>Áp dụng cho mọi dải gợi ý riêng, kể cả ở trang sản phẩm và trang mạch.</small></span></label>

          <fieldset>
            <legend>Màu khung</legend>
            <div className="br-pre">
              {PRESETS.map((p) => {
                const on = p.dark === d.config.dark && p.accent === d.config.accent
                return <button key={p.name} type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => set({ dark: p.dark, accent: p.accent })}><i style={{ background: `linear-gradient(135deg, ${p.dark} 50%, ${p.accent} 50%)` }} />{p.name}</button>
              })}
            </div>
            <div className="br-colors">
              <label><input type="color" value={d.config.dark} onChange={(e) => set({ dark: e.target.value })} />Màu nền <code>{d.config.dark}</code></label>
              <label><input type="color" value={d.config.accent} onChange={(e) => set({ accent: e.target.value })} />Màu nhấn <code>{d.config.accent}</code></label>
            </div>
          </fieldset>

          <label>Dòng chữ dưới logo
            <input type="text" maxLength={40} value={d.config.tagline} placeholder="Để trống = không hiện" onChange={(e) => set({ tagline: e.target.value })} />
          </label>
          <label>Ghi chú góc phải dưới
            <input type="text" maxLength={32} value={d.config.note} placeholder="Để trống = không hiện" onChange={(e) => set({ note: e.target.value })} />
          </label>
          <label className="br-check"><input type="checkbox" checked={d.config.topics} onChange={(e) => set({ topics: e.target.checked })} /><span><b>4 biểu tượng ESP32, IoT, STEM, DIY</b></span></label>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setD({ ...d, config: st.defaults })}>Về kiểu mặc định</button>
        </section>
      </div>

      <div className="br-bar">
        <h2>Ảnh từng sản phẩm</h2>
        <span className="badge" role="status">{!st.on ? 'Đang tắt' : st.pending ? `Đang ghép ${done}/${use.length}` : `Đã ghép ${use.filter((x) => x.url && !x.err).length}/${st.items.length}`}</span>
        <label className="pl-search"><Icon n="search" /><input type="search" placeholder="Tìm sản phẩm…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm sản phẩm" /></label>
        <button type="button" className="btn btn-ghost btn-sm" disabled={!st.on || st.pending > 0} onClick={rebuild}><Icon n="refresh" />Ghép lại tất cả</button>
      </div>
      <div className="br-grid">
        {shown.map((x) => {
          const framed = st.on && x.mode !== 'off' && x.url && !x.err
          return (
            <article key={x.id} className={`pl-card${x.id === pid ? ' on' : ''}${x.visible ? '' : ' off'}`}>
              <button type="button" className="pl-media" onClick={() => { setPid(x.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={`Xem thử ${x.name}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="pl-img" src={thumbOf(framed ? x.url : x.image)} alt="" loading="lazy" />
                {x.pending && <span className="pl-vc">Đang ghép…</span>}
              </button>
              <div className="pl-body">
                <Link className="pl-name" href={`/admin/products/${x.id}`}>{x.name}</Link>
                {x.err && x.mode !== 'off' && <small className="br-err">Chưa ghép được: {x.err}</small>}
                <select value={x.mode} onChange={(e) => setMode(x, e.target.value as Mode)} aria-label={`Cách canh ảnh của ${x.name}`}>
                  {MODES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </div>
            </article>
          )
        })}
      </div>
      {shown.length === 0 && <p className="muted">Không có sản phẩm phù hợp.</p>}
    </>
  )
}
