import View from './view'

// Danh sách đầy đủ: trang tĩnh. Có bộ lọc / từ khoá thì next.config.ts chuyển sang /loc/kien-thuc (trang động).
const none = Promise.resolve({})
export { generateMetadata } from './view'
export default function Page() { return <View searchParams={none} /> }
