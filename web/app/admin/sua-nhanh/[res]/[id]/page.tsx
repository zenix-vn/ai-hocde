'use client'

/*
 * Form rút gọn, mở trong ngăn kéo "Sửa nhanh" ở trang khách (components/QuickEdit.tsx).
 * Chỉ gửi những ô đã sửa: server giữ nguyên các trường không gửi. Đường dẫn (slug) cố ý không sửa ở đây.
 */

import { useParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { call, purgeSite, SITE_PURGED, SITE_WRITE } from '@/lib/client-api'
import type { QuickMsg } from '@/lib/admin-flag'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import { FieldInput, type Field, type Values } from '@/components/admin/Form'
import { VariantsPanel } from '@/components/admin/Extras'
import { MediaPanel } from '@/components/admin/Media'

const FIELDS: Record<string, string[]> = {
  products: ['name', 'price', 'compare_price', 'stock', 'track_stock', 'visible', 'featured', 'preorder', 'preorder_note', 'summary', 'body', 'specs'],
  articles: ['title', 'category', 'level', 'visible', 'featured', 'summary', 'body', 'cover', 'tags', 'sources'],
  pages: ['title', 'visible', 'description', 'body'],
  parts: ['name', 'price_hint', 'visible', 'summary', 'body', 'specs', 'pinout', 'image'],
  builds: ['title', 'level', 'minutes', 'visible', 'featured', 'summary', 'body', 'items', 'steps', 'cover'],
  lessons: ['title', 'minutes', 'visible', 'summary', 'body', 'items', 'wiring', 'code', 'explain', 'trouble', 'challenge', 'quiz'],
}
const BY_VARIANT = ['price', 'compare_price', 'stock'] // có phân loại: sửa ở tab Phân loại
const BY_FIRMWARE = ['name', 'summary', 'stock', 'track_stock', 'preorder', 'preorder_note'] // sản phẩm firmware: tên + mô tả ngắn lấy từ firmware

const tell = (m: QuickMsg) => { if (window.parent !== window) window.parent.postMessage(m, location.origin) }

export default function QuickEditPage() {
  const { res, id } = useParams<{ res: string; id: string }>()
  const [fields, setFields] = useState<Field[] | null>(null)
  const [v, setV] = useState<Values>({})
  const [base, setBase] = useState<Values>({})
  const [variants, setVariants] = useState(0)
  const [fw, setFw] = useState(0)
  const [varDirty, setVarDirty] = useState(false)
  const [mediaRev, setMediaRev] = useState(0)
  const [tab, setTab] = useState<'main' | 'img' | 'var'>('main')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const { toast } = useUi()
  const product = res === 'products'

  const countVariants = useCallback(async () => {
    if (!product) return
    const d = await call<{ variants: unknown[] }>(`/api/admin/products/${id}/variants`, { admin: true })
    setVariants(d.variants.length)
  }, [product, id])

  useEffect(() => {
    if (!FIELDS[res]) { setErr('Loại nội dung này chưa hỗ trợ sửa nhanh.'); return }
    Promise.all([
      call<{ fields: Field[] }>(`/api/admin/schema/${res}`, { admin: true }),
      call<Values>(`/api/admin/res/${res}/${id}`, { admin: true }),
      countVariants(),
    ]).then(([s, row]) => {
      const list = FIELDS[res].map((n) => s.fields.find((f) => f.name === n)).filter((f): f is Field => !!f)
      const o: Values = {}
      for (const f of list) o[f.name] = row[f.name] ?? ''
      setFw(Number(row.firmware_id) || 0)
      setV(o); setBase(o); setFields(list)
      tell({ aihdQuick: 'visible', on: !!Number(row.visible) })
    }).catch((e) => setErr(e.message))
  }, [res, id, countVariants])

  const changed = Object.keys(v).filter((k) => String(v[k] ?? '') !== String(base[k] ?? ''))
  const dirty = changed.length > 0
  const anyDirty = dirty || varDirty

  useEffect(() => { tell({ aihdQuick: 'dirty', on: anyDirty }) }, [anyDirty])

  // Mọi lần ghi (form, ảnh, phân loại) → báo trang khách bên ngoài tải lại nội dung.
  useEffect(() => {
    const write = () => tell({ aihdQuick: 'write' })
    const purged = () => tell({ aihdQuick: 'purged' })
    window.addEventListener(SITE_WRITE, write)
    window.addEventListener(SITE_PURGED, purged)
    return () => { window.removeEventListener(SITE_WRITE, write); window.removeEventListener(SITE_PURGED, purged) }
  }, [])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); form.current?.requestSubmit() }
      if (e.key === 'Escape' && !document.querySelector('.adm-modal')) tell({ aihdQuick: 'close' })
    }
    const leave = (e: BeforeUnloadEvent) => { if (anyDirty) e.preventDefault() }
    window.addEventListener('keydown', key)
    window.addEventListener('beforeunload', leave)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('beforeunload', leave) }
  }, [anyDirty])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (busy || !dirty) return
    setBusy(true)
    const sent = Object.fromEntries(changed.map((k) => [k, v[k]]))
    try {
      const out = await call<Values>(`/api/admin/res/${res}/${id}`, { method: 'PUT', json: sent, admin: true })
      // Chỉ thay ô chưa bị gõ thêm trong lúc chờ lưu.
      setV((p) => { const n = { ...p }; for (const k of changed) if (p[k] === sent[k]) n[k] = out[k] ?? ''; return n })
      setBase((p) => { const n = { ...p }; for (const k of changed) n[k] = out[k] ?? ''; return n })
      const on = !!Number(out.visible)
      tell({ aihdQuick: 'visible', on }) // trước khi báo xoá cache xong
      await purgeSite()
      toast('ok', on ? 'Đã lưu, trang đã cập nhật.' : 'Đã lưu. Nội dung đang ẩn với khách.')
    } catch (ex) { toast('warn', (ex as Error).message) }
    setBusy(false)
  }

  if (err) return <div className="qf"><Flash kind="warn">{err}</Flash></div>
  if (!fields) return <div className="qf"><Skeleton /></div>

  const hide = new Set([...(variants > 0 ? BY_VARIANT : []), ...(fw ? BY_FIRMWARE : [])])
  const shown = fields.filter((f) => !hide.has(f.name))
  const tabs = product ? ([['main', 'Nội dung & giá'], ['img', 'Ảnh'], ...(fw ? [] : [['var', `Phân loại${variants ? ` (${variants})` : ''}`]])] as [typeof tab, string][]) : []
  return (
    <div className="qf">
      {tabs.length > 0 && (
        <div className="qf-tabs" role="tablist" aria-label="Phần cần sửa">
          {tabs.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
        </div>
      )}
      {/* Tab chỉ ẩn chứ không gỡ, để phần đang gõ dở không mất. */}
      <form ref={form} className="adm-form cols" onSubmit={save} hidden={tab !== 'main'}>
        {fw > 0 && <p className="full muted qf-note">Tên và mô tả ngắn lấy từ firmware. <a href={`/admin/firmwares/${fw}`} target="_blank" rel="noopener">Sửa firmware</a></p>}
        {variants > 0 && <p className="full muted qf-note">Giá và tồn kho theo từng phân loại. <button type="button" className="linkbtn" onClick={() => setTab('var')}>Sửa phân loại</button></p>}
        {shown.map((f) => <FieldInput key={f.name} f={f} value={v[f.name]} onChange={(val) => setV((p) => ({ ...p, [f.name]: val }))} />)}
        <div className="qf-bar full">
          <span className={dirty ? 'dirty' : 'muted'} role="status">{busy ? 'Đang lưu…' : dirty ? 'Có thay đổi chưa lưu' : 'Chưa có thay đổi'}</span>
          <button className="btn btn-primary" disabled={busy || !dirty}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu'}</button>
        </div>
      </form>
      {product && <div hidden={tab !== 'img'}><MediaPanel key={mediaRev} id={Number(id)} /></div>}
      {product && !fw && (
        <div hidden={tab !== 'var'}>
          <VariantsPanel id={Number(id)} basePrice={Number(v.price) || 0} onDirty={setVarDirty}
            onSynced={(row) => {
              const p = Object.fromEntries(BY_VARIANT.filter((k) => k in row).map((k) => [k, row[k]]))
              setV((o) => ({ ...o, ...p })); setBase((o) => ({ ...o, ...p }))
              setMediaRev((n) => n + 1); countVariants().catch(() => {})
            }} />
        </div>
      )}
    </div>
  )
}
