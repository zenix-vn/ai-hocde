'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import { FieldInput, type Field, type Values } from '@/components/admin/Form'
import { FirmwareFiles, SalePanel, VariantsPanel } from '@/components/admin/Extras'
import { MediaPanel } from '@/components/admin/Media'
import { KbDraft } from '@/components/admin/KbDraft'

interface Schema { key: string; title: string; one: string; fields: Field[]; view_url: string }

/** Trường hiện ở cột phải "Tuỳ chọn nhanh" (theo thứ tự này); các trường còn lại nằm ở cột chính. */
const QUICK: Record<string, string[]> = {
  firmwares: ['visible', 'board_id', 'version', 'release_date', 'position', 'ota_enabled', 'ota_build', 'ota_min_build'],
  products: ['visible', 'featured', 'price', 'compare_price', 'stock', 'track_stock', 'category_id', 'board_id', 'sku', 'position'],
  boards: ['visible', 'chip', 'flash', 'position'],
  categories: ['visible', 'position'],
  pages: ['visible'],
  menu: ['visible', 'new_tab', 'kind', 'parent_id', 'position'],
  articles: ['visible', 'featured', 'category', 'level', 'icon', 'position'],
  parts: ['visible', 'kind', 'price_hint', 'icon', 'position'],
  builds: ['visible', 'featured', 'goal', 'level', 'solder', 'minutes', 'firmware', 'position'],
  lessons: ['visible', 'chapter', 'minutes', 'icon', 'position'],
  gifts: ['visible', 'kind', 'weight', 'quantity', 'valid_hours', 'position'],
  popups: ['visible', 'pages', 'starts_at', 'ends_at', 'delay', 'every_days', 'position'],
}

/** Khối phụ bên dưới form chính (để nhảy nhanh tới). */
function sections(res: string): { id: string; label: string }[] {
  if (res === 'firmwares') return [{ id: 'ban', label: 'Bán / phân phối qua cửa hàng' }, { id: 'tep', label: 'Tệp firmware & manifest' }]
  if (res === 'products') return [{ id: 'bien-the', label: 'Phân loại (biến thể)' }, { id: 'anh', label: 'Ảnh sản phẩm' }]
  return []
}

const snap = (v: Values) => JSON.stringify(v, Object.keys(v).sort())

export default function Edit() {
  const { res, id } = useParams<{ res: string; id: string }>()
  const router = useRouter()
  const isNew = id === 'new'
  const [schema, setSchema] = useState<Schema | null>(null)
  const [v, setV] = useState<Values>({})
  const [saved, setSaved] = useState('')
  const [msg, setMsg] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [mediaRev, setMediaRev] = useState(0) // lưu phân loại xong → tải lại khung ảnh (danh sách phân loại)
  const [tb, setTb] = useState<{ id: number; cost_cny: number; rate: number; url: string; shop: string } | null>(null) // nguồn Taobao (giá nhập)
  const form = useRef<HTMLFormElement>(null)
  const { toast } = useUi()

  useEffect(() => {
    setMsg(null)
    call<Schema>(`/api/admin/schema/${res}`, { admin: true })
      .then((s) => {
        setSchema(s)
        if (isNew) {
          const init: Values = {}
          for (const f of s.fields) {
            if (f.type === 'checkbox') init[f.name] = ['visible', 'track_stock'].includes(f.name) ? 1 : 0
            else init[f.name] = f.options?.[0] && !f.nullable ? f.options[0].value : f.type === 'number' ? 0 : ''
          }
          // Điền sẵn từ URL, ví dụ /admin/firmwares/new?board_id=3 (nút “+ Firmware” của từng mạch).
          const pre = new URLSearchParams(location.search)
          for (const f of s.fields) {
            const x = pre.get(f.name)
            if (x != null) init[f.name] = f.type === 'number' || f.type === 'checkbox' ? Number(x) || 0 : x
          }
          setV(init)
          setSaved(snap(init))
        } else {
          call<Values>(`/api/admin/res/${res}/${id}`, { admin: true })
            .then((row) => {
              const o: Values = {}
              for (const f of s.fields) o[f.name] = row[f.name] ?? ''
              setV(o)
              setSaved(snap(o))
            })
            .catch((e) => setMsg({ kind: 'warn', text: e.message }))
        }
      })
      .catch((e) => setMsg({ kind: 'warn', text: e.message }))
  }, [res, id, isNew])

  useEffect(() => {
    setTb(null)
    if (res !== 'products' || isNew) return
    call<{ draft: typeof tb }>(`/api/admin/taobao/by-product/${id}`, { admin: true }).then((r) => setTb(r.draft)).catch(() => {})
  }, [res, id, isNew])

  const dirty = !!schema && saved !== '' && snap(v) !== saved

  // Ctrl/Cmd + S để lưu; cảnh báo khi rời trang còn thay đổi chưa lưu.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); form.current?.requestSubmit() }
    }
    const leave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('keydown', key)
    window.addEventListener('beforeunload', leave)
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('beforeunload', leave) }
  }, [dirty])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const out = await call<Values>(isNew ? `/api/admin/res/${res}` : `/api/admin/res/${res}/${id}`, {
        method: isNew ? 'POST' : 'PUT', json: v, admin: true,
      })
      if (isNew) { setSaved(snap(v)); router.replace(`/admin/${res}/${out.id}`) }
      else {
        const o: Values = {}
        for (const f of schema?.fields ?? []) o[f.name] = out[f.name] ?? ''
        setV(o)
        setSaved(snap(o))
        toast('ok', 'Đã lưu.')
      }
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
    setBusy(false)
  }

  if (!schema) return msg ? <Flash kind="warn">{msg.text}</Flash> : <Skeleton />
  const view = isNew ? ''
    : schema.view_url ? schema.view_url.replace('{slug}', String(v.slug ?? ''))
    : res === 'firmwares' && v.slug ? `/firmware?q=${encodeURIComponent(String(v.slug))}` : ''
  const quickNames = (QUICK[res] ?? []).filter((n) => schema.fields.some((f) => f.name === n))
  const quick = quickNames.map((n) => schema.fields.find((f) => f.name === n)!)
  const main = schema.fields.filter((f) => !quickNames.includes(f.name))
  const extra = isNew ? [] : sections(res)
  const set = (name: string) => (val: unknown) => setV((p) => ({ ...p, [name]: val }))
  const title = String(v.name ?? v.title ?? v.label ?? '')

  return (
    <>
      <Link className="adm-back" href={`/admin/${res}`}><Icon n="back" />{schema.title}</Link>
      <div className="adm-head" style={{ marginTop: 8 }}>
        <h1>{isNew ? 'Thêm' : 'Sửa'} {schema.one}</h1>
        {!isNew && title && <span className="sub">{title}</span>}
      </div>
      {msg && <Flash kind={msg.kind}>{msg.text}</Flash>}
      {tb && (
        <Flash kind="ok">
          Nhập từ Taobao{tb.shop ? ` (${tb.shop})` : ''}: giá nhập <b>¥{tb.cost_cny.toLocaleString('vi-VN')}</b> ≈ {Math.round(tb.cost_cny * tb.rate).toLocaleString('vi-VN')} đ
          {' · '}<a href={tb.url} target="_blank" rel="noopener noreferrer">Xem hàng gốc</a>{' · '}<Link href={`/admin/taobao/${tb.id}`}>Nháp #{tb.id}</Link>
        </Flash>
      )}

      <div className="edit-layout">
        <div className="edit-main">
          {['articles', 'parts', 'builds'].includes(res) && (
            <KbDraft res={res} fields={schema.fields} values={v} isNew={isNew} onApply={(patch) => setV((p) => ({ ...p, ...patch }))} />
          )}
          <form ref={form} id="edit-form" className="card adm-form cols" onSubmit={save}>
            <h3 id="noi-dung" className="full">Nội dung</h3>
            {main.map((f) => <FieldInput key={f.name} f={f} value={v[f.name]} onChange={set(f.name)} />)}
            {/* Tuỳ chọn nhanh cũng thuộc form này (để kiểm tra bắt buộc + Enter để lưu), dù hiển thị ở cột phải. */}
            <div className="form-actions edit-actions-sm">
              <button className="btn btn-primary" disabled={busy}><Icon n="save" />{busy ? 'Đang lưu…' : 'Lưu'}</button>
              <Link className="btn btn-ghost" href={`/admin/${res}`}>Huỷ</Link>
              {dirty && <span className="dirty">Có thay đổi chưa lưu</span>}
            </div>
          </form>
          {!isNew && res === 'firmwares' && <SalePanel id={Number(id)} />}
          {!isNew && res === 'firmwares' && <FirmwareFiles id={Number(id)} version={String(v.version ?? '')} />}
          {!isNew && res === 'products' && (
            <VariantsPanel id={Number(id)} basePrice={Number(v.price) || 0}
              onSynced={(row) => { setV((p) => ({ ...p, ...row })); setSaved((s) => (s ? snap({ ...JSON.parse(s), ...row }) : s)); setMediaRev((n) => n + 1) }} />
          )}
          {!isNew && res === 'products' && <MediaPanel key={mediaRev} id={Number(id)} />}
        </div>

        <aside className="edit-side" aria-label="Tuỳ chọn nhanh">
          <div className="card side-save">
            <div className={`side-state${dirty ? ' dirty' : ''}`}>
              {busy ? 'Đang lưu…' : dirty ? 'Có thay đổi chưa lưu' : isNew ? 'Chưa lưu' : 'Đã lưu mọi thay đổi'}
            </div>
            <button type="submit" form="edit-form" className="btn btn-primary" disabled={busy}><Icon n="save" />Lưu{!isNew && <kbd>Ctrl S</kbd>}</button>
            <div className="side-row">
              {view && <a className="btn btn-ghost btn-sm" href={view} target="_blank" rel="noopener"><Icon n="ext" />Xem trên site</a>}
              <Link className="btn btn-ghost btn-sm" href={`/admin/${res}`}>Huỷ</Link>
            </div>
          </div>

          {quick.length > 0 && (
            <div className="card adm-form side-opts">
              <h3>Tuỳ chọn nhanh</h3>
              {quick.map((f) => (
                <div key={f.name} className={`q-${f.type}`}>
                  <FieldInput f={{ ...f, help: f.type === 'checkbox' ? undefined : f.help }} value={v[f.name]} onChange={set(f.name)} form="edit-form" />
                </div>
              ))}
            </div>
          )}

          {(extra.length > 0 || main.length > 6) && (
            <nav className="card side-toc" aria-label="Đi tới">
              <h3>Đi tới</h3>
              <a href="#noi-dung"><Icon n="page" />Nội dung</a>
              {extra.map((s) => <a key={s.id} href={`#${s.id}`}><Icon n={s.id === 'ban' ? 'cart' : s.id === 'tep' ? 'fw' : s.id === 'bien-the' ? 'tag' : 'box'} />{s.label}</a>)}
            </nav>
          )}
        </aside>
      </div>
    </>
  )
}
