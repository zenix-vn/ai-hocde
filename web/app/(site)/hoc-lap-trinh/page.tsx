import View, { generateMetadata as meta } from './view'

// Danh sách đầy đủ: trang tĩnh. Có bộ lọc / từ khoá thì next.config.ts chuyển sang /loc/hoc-lap-trinh (trang động).
const none = Promise.resolve({})
export const generateMetadata = () => meta({ searchParams: none })
export default function Page() { return <View searchParams={none} /> }
