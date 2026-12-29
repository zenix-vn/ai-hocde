import { buildSlugs } from '@/lib/api'
import View, { generateMetadata as meta } from './view'

// Trang tĩnh (dựng sẵn, bấm là hiện). Link xem trước ?xem=<mã> được next.config.ts chuyển sang /loc/hoc-lap-trinh/[slug].
// Không đọc searchParams ở đây: đọc là cả trang thành trang động, mỗi lần bấm phải chờ server.
type P = { params: Promise<{ slug: string }> }
const none = Promise.resolve({})
export const generateStaticParams = () => buildSlugs('lessons')
export const generateMetadata = ({ params }: P) => meta({ params, searchParams: none })
export default function Page({ params }: P) { return <View params={params} searchParams={none} /> }
