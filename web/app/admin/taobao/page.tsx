'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { STATUS_LABEL, thumb, type TbStatus } from '@/lib/taobao'
import { Flash } from '@/components/admin/Shell'
import { Empty, Icon, Skeleton, useUi } from '@/components/admin/ui'

interface Row {
  id: number; status: TbStatus; name: string; cn_title: string; image: string; cost_cny: number; price: number
  variants: number; shop: string; url: string; product_id: number | null; created_at: string
}
interface Conf { rate: number; markup: number; extra_vnd: number; token: string; ai_ready: boolean; ai_model: string }

const BADGE: Record<TbStatus, string> = { new: 'new', translating: 'shipping', ready: 'confirmed', approved: 'done', error: 'err' }
const TABS = [{ k: 'wait', label: 'Chờ duyệt' }, { k: 'approved', label: 'Đã duyệt' }, { k: 'all', label: 'Tất cả' }] as const

export default function TaobaoList() {
  const { toast, confirm } = useUi()
  const [rows, setRows] = useState<Row[] | null>(null)
  const [conf, setConf] = useState<Conf | null>(null)
  const [err, setErr] = useState('')
  const [zoom, setZoom] = useState<{ src: string; x: number; y: number } | null>(null)
  useEffect(() => {
    if (!zoom) return
    const off = () => setZoom(null)
    window.addEventListener('scroll', off, true)
    return () => window.removeEventListener('scroll', off, true)
  }, [zoom])
  const [tab, setTab] = useState<(typeof TABS)[number]['k']>('wait')
  const [ext, setExt] = useState<'unknown' | 'yes' | 'connected'>('unknown')
  const [showSet, setShowSet] = useState(false)

  const load = useCallback(() => {
    Promise.all([call<{ drafts: Row[] }>('/api/admin/taobao/drafts', { admin: true }), call<Conf>('/api/admin/taobao/config', { admin: true })])
      .then(([r, c]) => { setRows(r.drafts); setConf(c) })
      .catch((e) => setErr(e.message))
  }, [])
  useEffect(load, [load])

  // Extension có content script trên trang này: nó báo "có mặt", và nhận mã kết nối qua postMessage.
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.source !== 'aihd-ext') return
      if (e.data.type === 'hello') setExt((s) => (s === 'connected' ? s : e.data.connected ? 'connected' : 'yes'))
      if (e.data.type === 'connected') { setExt('connected'); toast('ok', 'Đã kết nối extension với site này.') }
      if (e.data.type === 'error') toast('warn', String(e.data.error))
    }
    window.addEventListener('message', on)
    window.postMessage({ source: 'aihd-admin', type: 'ping' }, location.origin)
    return () => window.removeEventListener('message', on)
  }, [toast])

  function connect() {
    if (!conf) return
    window.postMessage({ source: 'aihd-admin', type: 'connect', token: conf.token }, location.origin)
  }

  async function saveConf(patch: Record<string, unknown>, msg = 'Đã lưu cài đặt.') {
    try { setConf(await call<Conf>('/api/admin/taobao/config', { method: 'PUT', json: patch, admin: true })); toast('ok', msg) }
    catch (e) { toast('warn', (e as Error).message) }
  }

  async function del(r: Row) {
    if (!(await confirm({ title: 'Xoá nháp này?', text: r.product_id ? 'Sản phẩm đã tạo vẫn giữ nguyên, chỉ xoá bản nháp.' : 'Thao tác này không thể hoàn tác.', ok: 'Xoá', danger: true }))) return
    try { await call(`/api/admin/taobao/drafts/${r.id}`, { method: 'DELETE', admin: true }); load() } catch (e) { toast('warn', (e as Error).message) }
  }

  const shown = useMemo(() => (rows ?? []).filter((r) => tab === 'all' || (tab === 'approved' ? r.status === 'approved' : r.status !== 'approved')), [rows, tab])

  if (err && !rows) return <Flash kind="warn">{err}</Flash>
  if (!rows || !conf) return <><div className="adm-head"><h1>&nbsp;</h1></div><Skeleton /></>
  const waiting = rows.filter((r) => r.status !== 'approved').length

  return (
    <>
      <div className="adm-head">
        <h1>Nhập hàng Taobao</h1>
        <span className="badge" style={{ alignSelf: 'center' }}>{waiting} chờ duyệt</span>
        <span className="sp" />
        <button className="btn btn-ghost" onClick={() => setShowSet((s) => !s)}><Icon n="gear" />Cài đặt & extension</button>
      </div>

      {(showSet || ext !== 'connected' && rows.length === 0) && (
        <div className="tb-setup">
          <div className="card adm-form">
            <h3>Chrome extension</h3>
            {ext === 'connected' ? <p><span className="badge done">Đã kết nối</span> Extension đang gửi nháp về site này.</p>
              : ext === 'yes' ? <p><span className="badge new">Đã cài, chưa kết nối</span> Bấm nút bên dưới để kết nối.</p>
              : <p className="muted">Chưa thấy extension trên trình duyệt này. Cài: mở <code>chrome://extensions</code> → bật <b>Developer mode</b> → <b>Load unpacked</b> → chọn thư mục <code>extension/</code> trong repo ai-hocde, rồi tải lại trang này.</p>}
            <div className="form-actions">
              <button className="btn btn-primary" disabled={ext === 'unknown'} onClick={connect}><Icon n="key" />Kết nối extension với site này</button>
            </div>
            <label>Mã kết nối (dán vào phần Tuỳ chọn của extension nếu không bấm được nút trên)
              <input readOnly value={conf.token} onFocus={(e) => e.target.select()} />
            </label>
            <div className="form-actions">
              <button className="btn btn-ghost btn-sm" onClick={() => navigator.clipboard.writeText(conf.token).then(() => toast('ok', 'Đã chép mã.'))}>Chép mã</button>
              <button className="btn btn-sm btn-danger" onClick={async () => {
                if (await confirm({ title: 'Tạo mã mới?', text: 'Extension đang dùng mã cũ sẽ phải kết nối lại.', ok: 'Tạo mã mới', danger: true })) saveConf({ new_token: true }, 'Đã tạo mã mới — kết nối lại extension.')
              }}>Tạo mã mới</button>
            </div>
            <p className="hint">Cách dùng: lướt Taobao/Tmall → trang sản phẩm có nút <b>ai.hocde</b> ở cạnh phải → chọn ảnh → <b>Gửi về</b>. Ở trang tìm kiếm, rê chuột lên sản phẩm → <b>＋ Lấy về</b>. Nháp được dịch tự động và hiện ở đây để bạn sửa, duyệt.</p>
          </div>
          <ConfForm conf={conf} />
        </div>
      )}

      <div className="tb-tabs" role="tablist">
        {TABS.map((t) => (
          <button key={t.k} role="tab" aria-selected={tab === t.k} className={`btn btn-sm${tab === t.k ? ' btn-primary' : ' btn-ghost'}`} onClick={() => setTab(t.k)}>{t.label}</button>
        ))}
      </div>

      <div className="tbl-wrap">
        <table className="adm-table">
          <thead><tr><th style={{ width: 64 }}>Ảnh</th><th>Sản phẩm</th><th>Giá nhập</th><th>Giá bán</th><th>Phân loại</th><th>Trạng thái</th><th>Ngày gửi</th><th style={{ width: 1 }} /></tr></thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.id}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <td className="tb-th-cell">{r.image && (
                  <Link href={`/admin/taobao/${r.id}`} className="tb-th" aria-label={`Mở nháp ${r.name}`}
                    onMouseEnter={(e) => { const b = e.currentTarget.getBoundingClientRect(); setZoom({ src: thumb(r.image, 600), x: b.right + 12, y: b.top + b.height / 2 }) }}
                    onMouseLeave={() => setZoom(null)}>
                    <img src={thumb(r.image, 240)} alt="" referrerPolicy="no-referrer" loading="lazy" />
                  </Link>
                )}</td>
                <td>
                  <Link className="rowlink" href={`/admin/taobao/${r.id}`}>{r.name}</Link>
                  {r.name !== r.cn_title && <div className="muted tb-cn">{r.cn_title}</div>}
                  <div className="muted tb-cn">{r.shop && <>{r.shop} · </>}<a href={r.url} target="_blank" rel="noopener noreferrer">Xem trên Taobao <Icon n="ext" /></a></div>
                </td>
                <td style={{ whiteSpace: 'nowrap' }}>¥{r.cost_cny.toLocaleString('vi-VN')}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.price > 0 ? formatVnd(r.price) : '—'}</td>
                <td>{r.variants || '—'}</td>
                <td><span className={`badge ${BADGE[r.status]}`}>{STATUS_LABEL[r.status]}</span>
                  {r.product_id && <div><Link className="tb-cn" href={`/admin/products/${r.product_id}`}>Sản phẩm #{r.product_id}</Link></div>}</td>
                <td style={{ whiteSpace: 'nowrap' }}>{r.created_at.slice(0, 16)}</td>
                <td className="actions">
                  <Link className="btn btn-ghost btn-sm" href={`/admin/taobao/${r.id}`}><Icon n="edit" />{r.status === 'approved' ? 'Xem' : 'Duyệt'}</Link>
                  <button className="btn btn-danger btn-sm" onClick={() => del(r)} aria-label={`Xoá nháp ${r.id}`}><Icon n="trash" /></button>
                </td>
              </tr>
            ))}
            {shown.length === 0 && (
              <tr><td colSpan={8}><Empty icon="🛍" title={tab === 'approved' ? 'Chưa duyệt sản phẩm nào' : 'Chưa có nháp nào'}>
                {tab !== 'approved' && <p className="muted">Mở Taobao, vào trang sản phẩm và bấm nút <b>ai.hocde</b> của extension.</p>}
              </Empty></td></tr>
            )}
          </tbody>
        </table>
      </div>
      {zoom && <img className="tb-zoom" src={zoom.src} alt="" referrerPolicy="no-referrer" style={{ left: zoom.x, top: Math.min(Math.max(zoom.y, 170), window.innerHeight - 170) }} />}
    </>
  )
}

function ConfForm({ conf }: { conf: Conf }) {
  const sample = Math.ceil((10 * conf.rate * (1 + conf.markup / 100) + conf.extra_vnd) / 1000) * 1000
  return (
    <div className="card adm-form">
      <h3>Giá & dịch</h3>
      <p>Mặc định cho nháp mới: tỷ giá <b>{conf.rate.toLocaleString('vi-VN')} đ/¥</b> · lãi <b>{conf.markup}%</b> · phụ phí <b>{formatVnd(conf.extra_vnd)}</b>/sp
        {' '}(ví dụ ¥10 → {formatVnd(sample)}).</p>
      <p className="hint">Đổi ở <Link href="/admin/settings#taobao">Cài đặt → Nhập hàng Taobao</Link>. Ở từng nháp vẫn sửa riêng tỷ giá, lãi, giá bán được.</p>
      <p>{conf.ai_ready
        ? <><span className="badge done">AI sẵn sàng</span> Dịch và viết mô tả bằng <code>{conf.ai_model}</code> (dùng chung key, model, ngân sách với <Link href="/admin/tro-ly-ai">Trợ lý AI</Link>).</>
        : <><span className="badge new">Chưa có AI</span> Đang dùng dịch máy Google (chỉ dịch tên, thông số, phân loại). Nhập key OpenRouter + chọn model ở <Link href="/admin/tro-ly-ai">Trợ lý AI</Link> để AI viết mô tả.</>}</p>
      {conf.ai_ready && /:free$/.test(conf.ai_model) && <p className="hint">Model miễn phí thường chậm (1–3 phút mỗi lần dịch) và hay trả sai định dạng. Model nhỏ trả phí như gemini flash / gpt mini nhanh hơn nhiều, chỉ vài chục đồng mỗi sản phẩm.</p>}
    </div>
  )
}
