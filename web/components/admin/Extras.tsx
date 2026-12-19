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
