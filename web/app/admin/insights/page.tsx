'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { thumbOf } from '@/lib/img'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton } from '@/components/admin/ui'
import { Chart, METRICS, type Day } from '@/components/admin/InsightChart'

/*
 * Thống kê hành vi người dùng (dữ liệu first-party của site): xem → thêm giỏ → mua theo sản phẩm, firmware nạp/tải nhiều,
 * mạch được nạp nhiều, công thức build, bài viết, từ khoá tìm kiếm, nguồn truy cập.
 */

type Row = Record<string, string | number>
interface Data {
  days: number; kpi: Record<string, number>; prev: Record<string, number>; daily: Day[]; funnel: Record<string, number>
  products: Row[]; firmwares: Row[]; boards: Row[]; builds: Row[]; articles: Row[]
  searches: Row[]; zero_searches: Row[]; ai_goals: Row[]; sources: Row[]; devices: Row[]; pages: Row[]; nudges?: Row[] | null; tour?: Row[] | null; recs?: Row[] | null; rec_places?: Row[] | null; tracking_since: number
}

const RANGES = [7, 30, 90, 365]
const TABS = [
  ['products', 'Sản phẩm'], ['firmwares', 'Firmware'], ['boards', 'Mạch'], ['builds', 'Công thức build'],
  ['articles', 'Bài viết'], ['search', 'Tìm kiếm'], ['sources', 'Nguồn & thiết bị'], ['tour', 'Mục đích khách mới'], ['nudges', 'Lời mời'], ['recs', 'Gợi ý riêng'],
] as const
const PLACE: Record<string, string> = { order: 'Trang đơn hàng', flash_ok: 'Sau khi nạp xong', flash_err: 'Sau khi nạp lỗi', download: 'Sau khi tải file', board: 'Cuối trang mạch', guide: 'Cuối trang hướng dẫn', product: 'Cuối trang sản phẩm', card: 'Thẻ cho khách quay lại' }
const INVITE: Record<string, string> = { account: 'Đăng nhập', group: 'Nhóm Facebook', cart: 'Giỏ hàng còn món', follow: 'Báo bản firmware mới', product: 'Xem tiếp sản phẩm' }
const REC_PLACE: Record<string, string> = { home: 'Trang chủ', shop: 'Cửa hàng', product: 'Trang sản phẩm', board: 'Trang mạch' }
const WHY: Record<string, string> = { co_product: 'Hay xem cùng sản phẩm', co_firmware: 'Hay xem cùng firmware', link: 'Mua kèm (đặt tay)', board: 'Cùng mạch', category: 'Cùng danh mục', popular: 'Nhiều khách quan tâm', recent: 'Đã xem' }
const GOAL: Record<string, string> = {
  hoc: 'Học kiến thức', 'hoc/khoa': 'Học kiến thức → Học lập trình', 'hoc/bai': 'Học kiến thức → Đọc bài', 'hoc/linh-kien': 'Học kiến thức → Tra linh kiện', lam: 'Tự làm sản phẩm',
  mua: 'Mua sản phẩm', 'mua/xem': 'Mua sản phẩm → Xem cửa hàng', 'mua/tu-van': 'Mua sản phẩm → Cần tư vấn', nap: 'Nạp firmware', 'ho-tro': 'Cần hỗ trợ', 'ho-tro/don': 'Cần hỗ trợ → Tra đơn',
  'ho-tro/cach-nap': 'Cần hỗ trợ → Cách nạp', 'ho-tro/chat': 'Cần hỗ trợ → Hỏi AI', 'ho-tro/nhom': 'Cần hỗ trợ → Nhóm Facebook', 'tham-quan': 'Xem trang có gì',
}
const mmss = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} phút ${s % 60} giây` : `${s} giây`)
const DEV: Record<string, string> = { desktop: 'Máy tính', mobile: 'Điện thoại', tablet: 'Máy tính bảng' }

const n = (v: unknown) => Number(v) || 0
const fmt = (v: number) => v.toLocaleString('vi-VN')
const pct = (a: number, b: number) => (b > 0 ? `${Math.min(100, (a / b) * 100).toFixed(a / b < 0.1 ? 1 : 0)}%` : '—')

function Delta({ cur, prev }: { cur: number; prev: number }) {
  if (!prev && !cur) return null
  if (!prev) return <span className="in-delta up">mới</span>
  const d = (cur - prev) / prev
  if (Math.abs(d) < 0.005) return <span className="in-delta">±0%</span>
  return <span className={`in-delta ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d * 100).toFixed(0)}%</span>
}

function Bar({ v, max }: { v: number; max: number }) {
  return <span className="in-mini"><span style={{ width: `${max ? (v / max) * 100 : 0}%` }} /></span>
}

function Stars({ r, c }: { r: unknown; c: unknown }) {
  return n(c) ? <span className="in-star">★ {n(r).toFixed(1)} <small>({n(c)})</small></span> : <span className="muted">—</span>
}

export default function Insights() {
  const [days, setDays] = useState(30)
  const [d, setD] = useState<Data | null>(null)
  const [err, setErr] = useState('')
  const [metric, setMetric] = useState(0)
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('products')

  useEffect(() => {
    setErr('')
    call<Data>(`/api/admin/insights?days=${days}`, { admin: true }).then(setD).catch((e) => setErr(e.message))
  }, [days])

  const maxOf = useMemo(() => (rows: Row[] | undefined, k: string) => Math.max(0, ...(rows ?? []).map((r) => n(r[k]))), [])
  if (err) return <Flash kind="warn">{err}</Flash>

  const k = d?.kpi ?? {}, p = d?.prev ?? {}
  const tiles: [string, string, number, number, boolean?][] = [
    ['visitors', 'Khách truy cập', n(k.visitors), n(p.visitors)],
    ['signups', 'Đăng ký mới', n(k.signups), n(p.signups)],
    ['active', 'Thành viên hoạt động', n(k.active), n(p.active)],
    ['orders', 'Đơn hàng', n(k.orders), n(p.orders)],
    ['revenue', 'Doanh thu', n(k.revenue), n(p.revenue), true],
    ['flashes', 'Nạp firmware xong', n(k.flashes), n(p.flashes)],
  ]
  const f = d?.funnel ?? {}
  const steps: [string, number][] = [['Truy cập', n(f.visitors)], ['Xem sản phẩm', n(f.product)], ['Thêm vào giỏ', n(f.cart)], ['Vào thanh toán', n(f.checkout)], ['Đặt hàng', n(f.orders)]]

  return (
    <div className="in">
      <div className="adm-head">
        <h1>Thống kê hành vi</h1>
        <span className="sub">Người dùng thích sản phẩm nào, firmware nào được nạp nhiều, mạch nào được build nhiều — dữ liệu ghi trực tiếp trên site</span>
      </div>

      <div className="in-range" role="tablist" aria-label="Khoảng thời gian">
        {RANGES.map((r) => <button key={r} role="tab" aria-selected={days === r} onClick={() => setDays(r)}>{r === 365 ? '12 tháng' : `${r} ngày`}</button>)}
        {d && n(d.tracking_since) > 0 && <span className="muted small">Bắt đầu ghi từ {new Date(n(d.tracking_since) * 1000).toLocaleDateString('vi-VN')}</span>}
      </div>

      {!d ? <Skeleton /> : <>
        <div className="in-kpis">
          {tiles.map(([key, label, cur, prev, money]) => (
            <div key={key} className="card in-kpi">
              <span className="in-kpi-l">{label}</span>
              <b>{money ? formatVnd(cur) : fmt(cur)}</b>
              <span className="in-kpi-s"><Delta cur={cur} prev={prev} /><small>so với {days} ngày trước</small></span>
            </div>
          ))}
        </div>

        <section className="card in-card">
          <div className="in-card-h">
            <h2>{METRICS[metric].label} theo ngày</h2>
            <div className="in-seg" role="tablist" aria-label="Chỉ số">
              {METRICS.map((m, i) => <button key={m.k} role="tab" aria-selected={metric === i} onClick={() => setMetric(i)}>{m.label}</button>)}
            </div>
          </div>
          <Chart daily={d.daily} metric={METRICS[metric]} />
        </section>

        <section className="card in-card">
          <div className="in-card-h"><h2>Phễu mua hàng</h2><span className="muted small">Số khách (trình duyệt) khác nhau ở mỗi bước; đơn hàng tính từ lúc bắt đầu ghi · {n(k.users_total)} tài khoản Google đã đăng ký</span></div>
          <div className="in-funnel">
            {steps.map(([l, v], i) => (
              <div key={l} className="in-step">
                <span className="in-step-l">{l}</span>
                <div className="in-step-bar"><span style={{ width: `${steps[0][1] ? Math.min(100, Math.max(1.5, (v / steps[0][1]) * 100)) : 0}%` }} /></div>
                <b>{fmt(v)}</b>
                <small className="muted">{i === 0 ? '' : pct(v, steps[i - 1][1])}</small>
              </div>
            ))}
          </div>
        </section>

        <section className="card in-card">
          <div className="in-tabs" role="tablist">
            {TABS.map(([key, l]) => <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>{l}</button>)}
          </div>

          {tab === 'products' && <Table empty="Chưa có lượt xem / bán sản phẩm nào trong khoảng này."
            head={['Sản phẩm', 'Khách xem', 'Đọc trung bình', 'Thêm giỏ', 'Bấm Shopee', 'Đã bán', 'Doanh thu', 'Chuyển đổi', 'Đánh giá']}
            rows={d.products.map((r) => [
              <span key="n" className="in-prod">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.image ? <img src={thumbOf(String(r.image))} alt="" /> : <span className="in-noimg"><Icon n="box" /></span>}
                <span><Link href={`/san-pham/${r.slug}`} target="_blank">{r.name}</Link>{n(r.firmware_id) > 0 && <small>Sản phẩm số</small>}{!n(r.visible) && <small>đang ẩn</small>}</span>
              </span>,
              <span key="v" className="in-num">{fmt(n(r.views))}<Bar v={n(r.views)} max={maxOf(d.products, 'views')} /></span>,
              n(r.read_sec) ? mmss(n(r.read_sec)) : '—',
              fmt(n(r.carts)), fmt(n(r.shopee)), <b key="s">{fmt(n(r.sold))}</b>, n(r.revenue) ? formatVnd(n(r.revenue)) : '—',
              <span key="c" title="Số đơn / số khách xem">{pct(n(r.orders), n(r.views))}</span>, <Stars key="r" r={r.rating} c={r.reviews} />,
            ])} />}

          {tab === 'firmwares' && <Table empty="Chưa có dữ liệu firmware."
            head={['Firmware', 'Khách xem', 'Bấm nạp', 'Nạp xong', 'Lỗi', 'Tải file', 'Thiết bị đang chạy', 'Đánh giá']}
            rows={d.firmwares.map((r) => [
              <span key="n" className="in-name"><Link href={`/mach/${r.board_slug}?fw=${r.slug}`} target="_blank">{r.name}</Link><small>{r.board_name}{r.version ? ` · v${r.version}` : ''}</small></span>,
              fmt(n(r.views)), fmt(n(r.flash)),
              <span key="o" className="in-num"><b>{fmt(n(r.flash_ok))}</b><Bar v={n(r.flash_ok)} max={maxOf(d.firmwares, 'flash_ok')} /></span>,
              n(r.flash_err) ? <span key="e" className="in-bad">{fmt(n(r.flash_err))}</span> : '0', fmt(n(r.downloads)),
              <span key="d" title="Thiết bị kiểm tra cập nhật OTA trong khoảng này">{fmt(n(r.devices))}</span>, <Stars key="r" r={r.rating} c={r.reviews} />,
            ])} />}

          {tab === 'boards' && <Table empty="Chưa có dữ liệu mạch."
            head={['Mạch', 'Khách xem', 'Lượt nạp xong', 'Thiết bị đang chạy', 'Kit đã bán', 'Số firmware']}
            rows={d.boards.map((r) => [
              <span key="n" className="in-name"><Link href={`/mach/${r.slug}`} target="_blank">{r.name}</Link><small>{r.chip}</small></span>,
              fmt(n(r.views)),
              <span key="o" className="in-num"><b>{fmt(n(r.flash_ok))}</b><Bar v={n(r.flash_ok)} max={maxOf(d.boards, 'flash_ok')} /></span>,
              fmt(n(r.devices)), fmt(n(r.kits_sold)), fmt(n(r.fw_count)),
            ])} />}

          {tab === 'builds' && <>
            <Table empty="Chưa có công thức build nào."
              head={['Công thức build', 'Khách xem', 'Bấm “thêm cả bộ vào giỏ”', 'Bình luận']}
              rows={d.builds.map((r) => [
                <span key="n" className="in-name"><Link href={`/tu-build/${r.slug}`} target="_blank">{r.name}</Link></span>,
                <span key="v" className="in-num">{fmt(n(r.views))}<Bar v={n(r.views)} max={maxOf(d.builds, 'views')} /></span>,
                <b key="c">{fmt(n(r.carts))}</b>, fmt(n(r.comments)),
              ])} />
            {d.ai_goals.length > 0 && <><h3 className="in-h3">Người dùng nhờ AI gợi ý build gì</h3><Words rows={d.ai_goals} /></>}
          </>}

          {tab === 'articles' && <Table empty="Chưa có lượt đọc bài nào."
            head={['Bài viết', 'Khách đọc', 'Bình luận']}
            rows={d.articles.map((r) => [
              <span key="n" className="in-name"><Link href={`/kien-thuc/${r.slug}`} target="_blank">{r.name}</Link></span>,
              <span key="v" className="in-num">{fmt(n(r.views))}<Bar v={n(r.views)} max={maxOf(d.articles, 'views')} /></span>, fmt(n(r.comments)),
            ])} />}

          {tab === 'search' && <div className="in-two">
            <div><h3 className="in-h3">Từ khoá tìm nhiều</h3>
              <Table empty="Chưa có lượt tìm kiếm." head={['Từ khoá', 'Lượt tìm', 'Kết quả']}
                rows={d.searches.map((r) => [<a key="q" href={`/tim-kiem?q=${encodeURIComponent(String(r.q))}`} target="_blank" rel="noreferrer">{r.q}</a>, fmt(n(r.n)), n(r.results) === 0 ? <span key="z" className="in-bad">0</span> : fmt(n(r.results))])} /></div>
            <div><h3 className="in-h3">Tìm mà không ra kết quả <small className="muted">— gợi ý nhập thêm hàng / viết bài</small></h3>
              <Table empty="Không có — mọi lượt tìm đều có kết quả." head={['Từ khoá', 'Lượt tìm']}
                rows={d.zero_searches.map((r) => [String(r.q), fmt(n(r.n))])} /></div>
          </div>}

          {tab === 'tour' && (() => {
            const sum = (kind: string) => n((d.tour ?? []).find((r) => r.kind === kind)?.n)
            const picks = (d.tour ?? []).filter((r) => r.kind === 'tour_pick')
            return <>
              <p className="muted small">Bảng “Bạn đến đây để làm gì?”: <b>{fmt(sum('tour_view'))}</b> khách thấy, <b>{fmt(sum('tour_close'))}</b> khách tắt. Mỗi số là số khách khác nhau; một khách có thể chọn nhiều mục.</p>
              <Table empty="Chưa có khách nào chọn mục đích trong khoảng này." head={['Mục đích', 'Khách chọn', 'Trên số khách thấy']}
                rows={picks.map((r) => [GOAL[String(r.label)] ?? r.label, <b key="c">{fmt(n(r.n))}</b>, pct(n(r.n), sum('tour_view'))])} />
            </>
          })()}

          {tab === 'nudges' && <>
            <p className="muted small">Mỗi số là số khách khác nhau. Đăng ký được tính cho lời mời khách bấm gần nhất trong 30 phút trước khi đăng ký.</p>
            <Table empty="Chưa có lời mời nào được xem trong khoảng này." head={['Vị trí', 'Mời', 'Khách thấy', 'Bấm', 'Tỷ lệ bấm', 'Tắt', 'Đăng ký mới']}
              rows={(d.nudges ?? []).map((r) => {
                const [place, kind] = String(r.label).split('|')
                return [PLACE[place] ?? place, INVITE[kind] ?? kind, fmt(n(r.views)), <b key="c">{fmt(n(r.clicks))}</b>, pct(n(r.clicks), n(r.views)), fmt(n(r.closes)), kind === 'account' || kind === 'follow' ? fmt(n(r.signups)) : '—']
              })} />
          </>}

          {tab === 'recs' && <>
            <p className="muted small">Mỗi số là số khách khác nhau. Thêm giỏ và đặt hàng chỉ tính đúng món khách đã bấm (trong 24 giờ và 7 ngày).</p>
            <Table empty="Chưa có dải gợi ý nào được xem trong khoảng này." head={['Vị trí', 'Khách thấy', 'Bấm', 'Tỷ lệ bấm']}
              rows={(d.rec_places ?? []).map((r) => {
                const clicks = (d.recs ?? []).filter((x) => x.place === r.place).reduce((a, x) => a + n(x.clicks), 0)
                return [REC_PLACE[String(r.place)] ?? r.place, fmt(n(r.views)), <b key="c">{fmt(clicks)}</b>, pct(clicks, n(r.views))]
              })} />
            {(d.recs ?? []).length > 0 && <><h3 className="in-h3">Lý do gợi ý nào hiệu quả</h3>
              <Table empty="—" head={['Vị trí', 'Lý do', 'Bấm', 'Thêm giỏ', 'Đặt hàng']}
                rows={(d.recs ?? []).map((r) => [REC_PLACE[String(r.place)] ?? r.place, WHY[String(r.why)] ?? r.why, <b key="c">{fmt(n(r.clicks))}</b>, fmt(n(r.carts)), fmt(n(r.orders))])} /></>}
          </>}

          {tab === 'sources' && <div className="in-two">
            <div><h3 className="in-h3">Nguồn truy cập</h3>
              <p className="muted small">Lượt bấm vào nhóm cộng đồng Facebook: <b>{fmt(n(k.community))}</b> (kỳ trước {fmt(n(p.community))})</p>
              <p className="muted small">Lượt bấm xem video YouTube (sản phẩm, firmware, bài viết): <b>{fmt(n(k.videos))}</b> (kỳ trước {fmt(n(p.videos))})</p>
              <p className="muted small">Lượt bấm “Mua trên Shopee”: <b>{fmt(n(k.shopee))}</b> (kỳ trước {fmt(n(p.shopee))})</p>
              <Table empty="Chưa có — khách vào thẳng hoặc chưa đủ dữ liệu." head={['Nguồn', 'Khách']}
                rows={d.sources.map((r) => [String(r.source), <span key="v" className="in-num">{fmt(n(r.visitors))}<Bar v={n(r.visitors)} max={maxOf(d.sources, 'visitors')} /></span>])} /></div>
            <div><h3 className="in-h3">Thiết bị</h3>
              <Table empty="—" head={['Loại', 'Khách', 'Tỷ lệ']}
                rows={d.devices.map((r) => [DEV[String(r.dev)] ?? String(r.dev || 'Khác'), fmt(n(r.visitors)), pct(n(r.visitors), d.devices.reduce((a, x) => a + n(x.visitors), 0))])} />
              <h3 className="in-h3">Trang xem nhiều</h3>
              <Table empty="—" head={['Trang', 'Lượt xem', 'Khách']}
                rows={d.pages.map((r) => [<a key="p" href={String(r.page)} target="_blank" rel="noreferrer" className="in-path">{r.page}</a>, fmt(n(r.views)), fmt(n(r.visitors))])} /></div>
          </div>}
        </section>
        <p className="muted small">Khách = trình duyệt khác nhau (cookie ẩn danh), một khách xem lại cùng trang trong 30 phút chỉ tính một lần. Không lưu IP; bot/crawler bị loại. Đơn hàng & doanh thu lấy từ đơn không huỷ.</p>
      </>}
    </div>
  )
}

function Table({ head, rows, empty }: { head: string[]; rows: React.ReactNode[][]; empty: string }) {
  if (!rows.length) return <p className="muted in-empty">{empty}</p>
  return (
    <div className="tbl-wrap">
      <table className="adm-table in-table">
        <thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  )
}

function Words({ rows }: { rows: Row[] }) {
  return <div className="in-words">{rows.map((r) => <span key={String(r.q)}>{r.q} <b>{n(r.n)}</b></span>)}</div>
}
