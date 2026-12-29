import { api, type Row } from '@/lib/api'
import { plain } from '@/lib/search'
import { SerialBox } from '@/components/Fw'
import Crumb from '@/components/Crumb'
import FirmwareFinder from '@/components/FirmwareFinder'
import '../../board.css'

export const metadata = {
  title: 'Tải & nạp firmware ESP32 theo mạch',
  description: 'Tìm firmware ESP32 theo mạch và màn hình, nạp ngay bằng Chrome trên máy tính hoặc điện thoại (Android, iPhone cổng USB-C), không cần cài phần mềm.',
}

/** Chỉ gửi xuống trình duyệt những trường cần cho thẻ và tìm kiếm. */
const slimBoard = (b: Row) => ({
  id: b.id, slug: b.slug, name: b.name, icon: b.icon, chip: b.chip, display: b.display, flash: b.flash, summary: b.summary,
  firmwares: (b.firmwares ?? []).map((f: Row) => ({
    id: f.id, slug: f.slug, name: f.name, icon: f.icon, version: f.version, release_date: f.release_date,
    summary: plain(f.summary).slice(0, 300), gated: f.gated, sale_price: f.sale_price, manifest: f.manifest ? 1 : 0,
  })),
})

export default async function Catalog({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams
  const data = await api<{ boards: Row[] }>('/api/catalog')
  const boards = (data?.boards ?? []).map(slimBoard)
  return (
    <main id="main">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Firmware' }]} />
          <h1>Firmware cho <span>mạch của bạn</span></h1>
          <p className="lead">Chọn mạch bạn đang có (hoặc gõ tên firmware), rồi chọn firmware muốn chạy — nạp thẳng từ trình duyệt, không cần cài phần mềm.</p>
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          <FirmwareFinder boards={boards} initialQ={String(q).slice(0, 80)} />
          <div style={{ marginTop: 36 }}><SerialBox /></div>
        </div>
      </section>
    </main>
  )
}
