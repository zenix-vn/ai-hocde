import type { Metadata } from 'next'
import { api } from '@/lib/api'
import type { CtvConf } from '@/lib/ctv'
import { pct } from '@/lib/ctv'
import Ctv from '@/components/Ctv'
import '../../account.css'
import '../../ctv.css'

const conf = () => api<CtvConf>('/api/ctv').catch(() => null)

export async function generateMetadata(): Promise<Metadata> {
  const c = await conf()
  return {
    title: 'Cộng tác viên bán hàng',
    description: `Giới thiệu khách mua mạch ESP32, robot AI và linh kiện ở ai.hocde.vn, nhận hoa hồng ${c ? pct(c.rate) : ''} trên tiền hàng.`,
    alternates: { canonical: '/cong-tac-vien' },
    ...(c?.on ? {} : { robots: { index: false, follow: false } }),
  }
}

export default async function Page() {
  return <Ctv conf={await conf()} />
}
