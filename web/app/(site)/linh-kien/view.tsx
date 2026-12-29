import Link from 'next/link'
import type { Metadata } from 'next'
import { api, type Row } from '@/lib/api'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'
import { KIND_ICON, KbNav, PartCard } from '@/components/Kb'

type Meta = { kinds: Row[]; n_parts: number; n_lessons: number }
type SP = Promise<{ kind?: string; q?: string }>

export const metadata: Metadata = {
  title: 'Thư viện linh kiện ESP32: thông số, sơ đồ chân',
  description: 'Mạch ESP32, màn hình, cảm biến, loa, micro, pin, LED… kèm thông số, cách nối với ESP32, giá tham khảo và lưu ý cho người mới.',
  alternates: { canonical: '/linh-kien' },
}

export default async function Parts({ searchParams }: { searchParams: SP }) {
  const { kind = '', q = '' } = await searchParams
  const qs = new URLSearchParams({ ...(kind && { kind }), ...(q && { q }) })
  const [m, d] = await Promise.all([api<Meta>('/api/kb/meta'), api<{ parts: Row[] }>(`/api/kb/parts?${qs}`)])
  const list = d?.parts ?? []
  const kinds = (m?.kinds ?? []).filter((k) => Number(k.n) > 0)
  const href = (k: string) => {
    const p = new URLSearchParams({ ...(k && { kind: k }), ...(q && { q }) })
    const t = p.toString()
    return `/linh-kien${t ? `?${t}` : ''}`
  }
  return (
    <main id="main">
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Kiến thức', href: '/kien-thuc' }, { label: 'Linh kiện' }]} />
          <KbNav on="linh-kien" lessons={Number(m?.n_lessons ?? 0)} />
          <h1>Thư viện <span>linh kiện</span></h1>
          <p className="lead">Linh kiện hay dùng với ESP32: là gì, thông số chính, nối chân nào, giá tham khảo — và những lỗi người mới hay gặp.</p>
          {kinds.length > 1 && (
            <div className="toc">
              <Link prefetch={false} href={href('')} className={!kind ? 'on' : ''}><Icon name="layers" /> Tất cả ({m?.n_parts ?? 0})</Link>
              {kinds.map((k) => (
                <Link key={k.value} prefetch={false} href={href(k.value)} className={kind === k.value ? 'on' : ''}><Icon name={KIND_ICON[k.value] ?? 'chip'} /> {k.label} ({k.n})</Link>
              ))}
            </div>
          )}
        </div>
      </div>
      <section className="tight">
        <div className="wrap">
          <form className="shop-bar" action="/linh-kien" method="get" role="search">
            {kind && <input type="hidden" name="kind" value={kind} />}
            <div className="field-search">
              <Icon name="search" />
              <input type="search" name="q" defaultValue={q} placeholder="Tìm linh kiện: OLED, I2S, pin, cảm biến…" aria-label="Tìm linh kiện" />
            </div>
            <button className="btn btn-ghost">Tìm</button>
          </form>
          {list.length ? (
            <div className="grid g4">{list.map((p) => <PartCard key={p.slug} p={p} />)}</div>
          ) : (
            <div className="card empty">
              {kind || q ? <>Không có linh kiện phù hợp. <Link href="/linh-kien">Xem tất cả</Link></> : 'Thư viện linh kiện đang được biên soạn — quay lại sớm nhé.'}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
