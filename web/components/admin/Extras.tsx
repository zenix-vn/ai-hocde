'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { Flash } from './Shell'
import { useUi } from './ui'
import Link from 'next/link'

interface FwFile { name: string; size: number; sha256: string; url: string }
type Msg = { kind: 'ok' | 'warn'; text: string } | null

export function FirmwareFiles({ id, version }: { id: number; version: string }) {
  const [ver, setVer] = useState(version)
  const [dir, setDir] = useState('')
  const [files, setFiles] = useState<FwFile[]>([])
  const [msg, setMsg] = useState<Msg>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => setVer(version), [version])

  const load = useCallback(() => {
    call<{ dir: string; files: FwFile[] }>(`/api/admin/firmwares/${id}/files?v=${encodeURIComponent(ver)}`, { admin: true })
      .then((d) => { setDir(d.dir); setFiles(d.files) })
      .catch((e) => setMsg({ kind: 'warn', text: e.message }))
  }, [id, ver])
  useEffect(load, [load])

  async function upload(e: React.FormEvent) {
    e.preventDefault()
    const fl = input.current?.files
    if (!fl?.length) return
    const fd = new FormData()
    fd.set('v', ver)
    for (const f of Array.from(fl)) fd.append('files', f)
    try {
      const r = await call<{ uploaded: number; skipped: string[] }>(`/api/admin/firmwares/${id}/upload`, { method: 'POST', body: fd, admin: true })
      setMsg(r.skipped.length
        ? { kind: 'warn', text: `Đã tải ${r.uploaded} file. Bỏ qua: ${r.skipped.join('; ')}` }
        : { kind: 'ok', text: `Đã tải lên ${r.uploaded} file.` })
      if (input.current) input.current.value = ''
      load()
    } catch (ex) {
      setMsg({ kind: 'warn', text: (ex as Error).message })
    }
  }
  async function manifest() {
    try {
      const r = await call<{ parts: number }>(`/api/admin/firmwares/${id}/manifest`, { method: 'POST', admin: true })
      setMsg({ kind: 'ok', text: `Đã tạo manifest.json (${r.parts} phần) và gắn vào firmware — tải lại trang để thấy ô Manifest.` })
    } catch (ex) {
      setMsg({ kind: 'warn', text: (ex as Error).message })
    }
  }
  return (
    <div className="card adm-form" id="tep" style={{ marginTop: 18 }}>
      <h3>Tệp firmware — thư mục <code>{dir}/</code></h3>
      {msg && <Flash kind={msg.kind}>{msg.text}</Flash>}
      {files.length ? (
        <div className="tbl-wrap">
          <table className="adm-table"><tbody>
            <tr><th>File</th><th>Dung lượng</th><th>SHA-256</th></tr>
            {files.map((f) => (
              <tr key={f.name}>
                <td><a href={f.url} download>{f.name}</a><br /><small><code>{f.url}</code></small></td>
                <td>{(f.size / 1048576).toLocaleString('vi-VN', { maximumFractionDigits: 2 })} MB</td>
                <td><small className="sum">{f.sha256 || '(file lớn)'}</small></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      ) : <p className="muted">Chưa có file trong thư mục này.</p>}
      <form onSubmit={upload} className="upload-row">
        <label>Thư mục phiên bản<input type="text" value={ver} onChange={(e) => setVer(e.target.value)} /></label>
        <label>Chọn file (.bin .zip .json .txt — tối đa 64 MB/file)<input ref={input} type="file" multiple required /></label>
        <button className="btn btn-ghost">⬆ Tải lên</button>
      </form>
      <div className="upload-row">
        <p className="muted">Tạo <code>manifest.json</code> từ ô “File rời” (địa chỉ + URL) và chip của mạch, rồi gắn vào firmware để có nút “Kết nối &amp; Nạp ngay”.</p>
        <button type="button" className="btn btn-ghost" onClick={manifest}>🧩 Tạo manifest từ “File rời”</button>
      </div>
    </div>
  )
}

export function ProductImages({ onPick }: { onPick: (url: string, as: 'main' | 'gallery') => void }) {
  const [images, setImages] = useState<string[]>([])
  const [msg, setMsg] = useState<Msg>(null)
  const input = useRef<HTMLInputElement>(null)
  const load = useCallback(() => {
    call<{ images: string[] }>('/api/admin/uploads', { admin: true }).then((d) => setImages(d.images)).catch(() => {})
  }, [])
  useEffect(load, [load])

  async function upload(e: React.FormEvent) {
    e.preventDefault()
    const f = input.current?.files?.[0]
    if (!f) return
    const fd = new FormData()
    fd.set('file', f)
    try {
      const r = await call<{ url: string }>('/api/admin/uploads', { method: 'POST', body: fd, admin: true })
      setMsg({ kind: 'ok', text: `Đã tải lên ${r.url} — bấm “Ảnh chính” hoặc “Ảnh phụ” bên dưới rồi nhớ bấm Lưu.` })
      if (input.current) input.current.value = ''
      load()
    } catch (ex) {
      setMsg({ kind: 'warn', text: (ex as Error).message })
    }
  }
  return (
    <div className="card adm-form" style={{ marginTop: 18 }}>
      <h3>Ảnh</h3>
      {msg && <Flash kind={msg.kind}>{msg.text}</Flash>}
      <form onSubmit={upload} className="upload-row">
        <label>Chọn ảnh (jpg, png, webp, gif — tối đa 5 MB)<input ref={input} type="file" accept="image/png,image/jpeg,image/webp,image/gif" required /></label>
        <button className="btn btn-ghost">⬆ Tải lên</button>
      </form>
      <div className="thumbs">
        {images.map((u) => (
          <div key={u} style={{ width: 130 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={u} alt="" style={{ width: 130, height: 130 }} />
            <button type="button" className="linkbtn" onClick={() => onPick(u, 'main')}>Ảnh chính</button>{' · '}
            <button type="button" className="linkbtn" onClick={() => onPick(u, 'gallery')}>Ảnh phụ</button>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Bán firmware: bật “đăng bán” → firmware thành một sản phẩm trong cửa hàng; tệp bị khoá, chỉ tải được qua đơn đã thanh toán. */
export function SalePanel({ id }: { id: number }) {
  const { toast } = useUi()
  const [st, setSt] = useState<{ enabled: boolean; price: number; compare_price: number; visible: number; product_id: number; ota_enabled: boolean } | null>(null)
  const [price, setPrice] = useState('0')
  const [compare, setCompare] = useState('0')
  const [enabled, setEnabled] = useState(false)
  const [visible, setVisible] = useState(true)
  const [busy, setBusy] = useState(false)
  const [warn, setWarn] = useState('')

  useEffect(() => {
    call<NonNullable<typeof st>>(`/api/admin/firmwares/${id}/sale`, { admin: true })
      .then((d) => { setSt(d); setEnabled(d.enabled); setPrice(String(d.price)); setCompare(String(d.compare_price)); setVisible(!!d.visible) })
      .catch((e) => toast('warn', e.message))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      const r = await call<{ enabled: boolean; warning?: string }>(`/api/admin/firmwares/${id}/sale`, {
        method: 'PUT', admin: true, json: { enabled, price: Number(price) || 0, compare_price: Number(compare) || 0, visible },
      })
      setWarn(r.warning ?? '')
      toast('ok', enabled ? 'Đã lưu: firmware đang được bán/phát qua cửa hàng.' : 'Đã tắt bán: firmware tải công khai như trước.')
      const d = await call<NonNullable<typeof st>>(`/api/admin/firmwares/${id}/sale`, { admin: true })
      setSt(d)
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
    setBusy(false)
  }
  if (!st) return null
  const free = (Number(price) || 0) <= 0
  return (
    <form id="ban" className="card adm-form" onSubmit={save} style={{ marginTop: 18 }}>
      <h3>🛒 Bán / phân phối qua cửa hàng</h3>
      <p className="muted">Bật mục này thì firmware trở thành <b>một sản phẩm</b> trong cửa hàng. Tệp firmware bị <b>khoá</b>: khách phải thêm vào giỏ → đặt hàng mới thấy link tải/nạp. Tắt thì firmware tải công khai như bình thường.</p>
      <label className="check"><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> Đăng bán / phân phối qua đơn hàng</label>
      {enabled && (
        <>
          <div className="adm-form-grid">
            <label>Giá bán (VND) — 0 = miễn phí
              <input type="number" min={0} value={price} onChange={(e) => setPrice(e.target.value)} />
            </label>
            <label>Giá gốc gạch ngang (VND, 0 = không)
              <input type="number" min={0} value={compare} onChange={(e) => setCompare(e.target.value)} />
            </label>
          </div>
          <label className="check"><input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} /> Hiển thị trong cửa hàng và trang firmware</label>
          <div className="callout">
            {free
              ? <>Miễn phí: khách bấm <b>“Nhận miễn phí”</b> → đơn 0đ tự hoàn tất, <b>link tải hiện ngay</b>, bạn không phải duyệt.</>
              : <>Có phí: khách thanh toán bằng <b>mã VietQR tạo tự động</b> (nội dung <code>AIHD &lt;mã đơn&gt;</code>). Khi nhận được tiền, vào <Link href="/admin/orders">Đơn hàng</Link> bấm <b>“Xác nhận đã nhận tiền &amp; kích hoạt tải”</b> thì link tải mở cho khách. Cần điền BIN và số tài khoản ở <Link href="/admin/settings">Cài đặt → Cửa hàng</Link>.</>}
          </div>
          {st.ota_enabled && <Flash kind="warn">Đang bật tự cập nhật (OTA): file OTA vẫn tải công khai được qua địa chỉ OTA để thiết bị tự nâng cấp. Tắt OTA nếu muốn khoá hoàn toàn.</Flash>}
          {st.product_id > 0 && <p className="muted small">Sản phẩm trong cửa hàng: <Link href={`/admin/products/${st.product_id}`}>mở trang sản phẩm</Link> (tên, biểu tượng, mô tả tự đồng bộ từ firmware).</p>}
        </>
      )}
      {warn && <Flash kind="warn">{warn}</Flash>}
      <div className="form-actions"><button className="btn btn-primary" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu cài đặt bán'}</button></div>
    </form>
  )
}

interface VRow { id?: number; opt1: string; opt2: string; sku: string; price: number; compare_price: number; stock: number; image: string; visible: number; sold?: number }
const splitVals = (s: string) => [...new Set(s.split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))]

/**
 * Phân loại sản phẩm (biến thể): tối đa 2 nhóm, mỗi tổ hợp có giá, giá gốc, tồn, SKU, ảnh riêng.
 * Lưu cả bộ một lần; server đồng bộ giá thấp nhất + tổng tồn về sản phẩm (gọi onSynced để form chính cập nhật theo).
 */
export function VariantsPanel({ id, basePrice, onSynced }: { id: number; basePrice: number; onSynced: (row: Record<string, unknown>) => void }) {
  const { toast, confirm } = useUi()
  const [n1, setN1] = useState('')
  const [n2, setN2] = useState('')
  const [rows, setRows] = useState<VRow[]>([])
  const [track, setTrack] = useState(true)
  const [digital, setDigital] = useState(false)
  const [vals1, setVals1] = useState('')
  const [vals2, setVals2] = useState('')
  const [saved, setSaved] = useState('')
  const [busy, setBusy] = useState(false)
  const snapV = (a: string, b: string, r: VRow[]) => JSON.stringify([a, b, r])

  const load = useCallback(() => {
    call<{ opt1_name: string; opt2_name: string; track_stock: number; digital: boolean; variants: VRow[] }>(`/api/admin/products/${id}/variants`, { admin: true })
      .then((d) => {
        setN1(d.opt1_name); setN2(d.opt2_name); setRows(d.variants); setTrack(!!Number(d.track_stock)); setDigital(d.digital)
        setVals1(splitVals(d.variants.map((v) => v.opt1).join(',')).join(', '))
        setVals2(splitVals(d.variants.map((v) => v.opt2).join(',')).join(', '))
        setSaved(snapV(d.opt1_name, d.opt2_name, d.variants))
      })
      .catch((e) => toast('warn', e.message))
  }, [id, toast])
  useEffect(load, [load])

  if (digital) return null
  const dirty = saved !== '' && snapV(n1, n2, rows) !== saved
  const set = (i: number, k: keyof VRow, val: string | number) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: val } : r)))

  // Sinh tổ hợp còn thiếu từ hai ô giá trị (giữ nguyên dòng đã có).
  function generate() {
    const a = splitVals(vals1), b = n2.trim() ? splitVals(vals2) : ['']
    if (!n1.trim() || !a.length) { toast('warn', 'Nhập tên nhóm 1 và các giá trị (cách nhau dấu phẩy).'); return }
    if (n2.trim() && !b.length) { toast('warn', 'Nhập các giá trị cho nhóm 2.'); return }
    const have = new Set(rows.map((r) => `${r.opt1}\u0000${n2.trim() ? r.opt2 : ''}`))
    const add: VRow[] = []
    for (const x of a) for (const y of b) if (!have.has(`${x}\u0000${y}`)) add.push({ opt1: x, opt2: y, sku: '', price: basePrice, compare_price: 0, stock: 0, image: '', visible: 1 })
    setRows([...rows, ...add])
    toast('ok', add.length ? `Đã thêm ${add.length} phân loại — điền giá, tồn kho rồi bấm Lưu phân loại.` : 'Các tổ hợp đã có đủ.')
  }

  async function save() {
    setBusy(true)
    try {
      const r = await call<{ product: Record<string, unknown> }>(`/api/admin/products/${id}/variants`, {
        method: 'PUT', admin: true,
        json: { opt1_name: n1, opt2_name: n2, variants: rows.map((x) => ({ ...x, price: Number(x.price) || 0, compare_price: Number(x.compare_price) || 0, stock: Number(x.stock) || 0 })) },
      })
      toast('ok', rows.length ? 'Đã lưu phân loại.' : 'Đã bỏ phân loại — sản phẩm dùng giá/tồn chung.')
      if (r.product) onSynced(r.product)
      load()
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="card adm-form" id="bien-the" style={{ marginTop: 18 }}>
      <h3>Phân loại (biến thể)</h3>
      <p className="muted">
        Ví dụ: nhóm 1 “Màu sắc” = Đen, Trắng · nhóm 2 “Màn hình” = 2.4&quot;, 3.5&quot;. Khi có phân loại, khách phải chọn trước khi thêm vào giỏ;
        giá, giá gốc và tồn kho lấy theo từng phân loại{track ? '' : ' (sản phẩm đang tắt theo dõi tồn kho nên luôn còn hàng)'}.
      </p>
      <div className="var-groups">
        <label>Tên nhóm 1<input type="text" value={n1} onChange={(e) => setN1(e.target.value)} placeholder="Màu sắc" maxLength={40} /></label>
        <label>Giá trị nhóm 1<input type="text" value={vals1} onChange={(e) => setVals1(e.target.value)} placeholder="Đen, Trắng" /></label>
        <label>Tên nhóm 2 (tuỳ chọn)<input type="text" value={n2} onChange={(e) => setN2(e.target.value)} placeholder="Màn hình" maxLength={40} /></label>
        <label>Giá trị nhóm 2<input type="text" value={vals2} onChange={(e) => setVals2(e.target.value)} placeholder='2.4", 3.5"' disabled={!n2.trim()} /></label>
      </div>
      <div className="form-actions" style={{ marginTop: 0 }}>
        <button type="button" className="btn btn-ghost btn-sm" onClick={generate}>Tạo các tổ hợp</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRows([...rows, { opt1: '', opt2: '', sku: '', price: basePrice, compare_price: 0, stock: 0, image: '', visible: 1 }])}>+ Thêm một dòng</button>
      </div>
      {rows.length > 0 && (
        <div className="tbl-wrap">
          <table className="adm-table var-table"><thead><tr>
            <th>{n1 || 'Nhóm 1'}</th>{n2.trim() && <th>{n2}</th>}<th>Giá (đ)</th><th>Giá gốc</th><th>Tồn</th><th>SKU</th><th>Ảnh (URL)</th><th>Hiện</th>
          </tr></thead><tbody>
            {rows.map((r, i) => (
              <tr key={r.id ?? `n${i}`} className={r.visible ? '' : 'off'}>
                <td><input type="text" value={r.opt1} onChange={(e) => set(i, 'opt1', e.target.value)} aria-label="Giá trị nhóm 1" /></td>
                {n2.trim() && <td><input type="text" value={r.opt2} onChange={(e) => set(i, 'opt2', e.target.value)} aria-label="Giá trị nhóm 2" /></td>}
                <td><input type="number" min={0} value={r.price} onChange={(e) => set(i, 'price', e.target.value)} aria-label="Giá" /></td>
                <td><input type="number" min={0} value={r.compare_price} onChange={(e) => set(i, 'compare_price', e.target.value)} aria-label="Giá gốc" /></td>
                <td><input type="number" min={0} value={r.stock} onChange={(e) => set(i, 'stock', e.target.value)} aria-label="Tồn kho" disabled={!track} />
                  {!!r.sold && <small className="muted">đã bán {r.sold}</small>}</td>
                <td><input type="text" value={r.sku} onChange={(e) => set(i, 'sku', e.target.value)} aria-label="SKU" /></td>
                <td><input type="text" value={r.image} onChange={(e) => set(i, 'image', e.target.value)} placeholder="/uploads/…" aria-label="Ảnh" /></td>
                <td><input type="checkbox" checked={!!r.visible} onChange={(e) => set(i, 'visible', e.target.checked ? 1 : 0)} aria-label="Hiện" />{' '}
                  <button type="button" className="linkbtn danger" aria-label="Xoá dòng"
                  onClick={async () => (!r.id || await confirm({ title: 'Xoá phân loại này?', text: 'Đơn cũ vẫn giữ tên phân loại. Muốn tạm ngừng bán thì chỉ cần bỏ “Hiện”.', ok: 'Xoá', danger: true })) && setRows(rows.filter((_, j) => j !== i))}>✕</button></td>
              </tr>
            ))}
          </tbody></table>
        </div>
      )}
      <div className="form-actions">
        <button type="button" className="btn btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu phân loại'}</button>
        {dirty && <span className="dirty">Phân loại có thay đổi chưa lưu</span>}
        {!rows.length && saved !== '' && <span className="muted">Chưa có phân loại — sản phẩm bán theo giá/tồn chung ở trên.</span>}
      </div>
    </div>
  )
}
