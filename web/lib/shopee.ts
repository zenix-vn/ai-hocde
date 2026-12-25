import type { Row } from '@/lib/api'

/** Hàng chỉ bán qua link tiếp thị liên kết (server tính sẵn cờ `affiliate`). */
export const isAff = (p: Row) => Number(p.affiliate) === 1
/** Link Shopee của sản phẩm vật lý (sản phẩm số không bán trên Shopee). */
export const shopeeUrl = (p: Row) => (Number(p.firmware_id) > 0 ? '' : String(p.shopee_url || ''))
