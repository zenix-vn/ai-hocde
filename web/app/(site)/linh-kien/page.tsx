import View from './view'

// Danh sách đầy đủ: trang tĩnh. Có bộ lọc / từ khoá thì next.config.ts chuyển sang /loc/linh-kien (trang động).
const none = Promise.resolve({})
export { metadata } from './view'
export default function Page() { return <View searchParams={none} /> }
