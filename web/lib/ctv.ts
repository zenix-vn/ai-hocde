// Cộng tác viên (server/ctv.go). Tỷ lệ hoa hồng lưu theo phần vạn: 500 = 5%.
import { bankName } from './vietqr'

export type CtvStats = Record<'orders' | 'revenue' | 'revenue_done' | 'cancelled' | 'commission' | 'wait' | 'hold' | 'earned' | 'paid' | 'due' | 'visits' | 'visits_30d', number>
export interface CtvOrder { id?: number; code: string; created_at: string; status: string; via: string; base: number; commission: number; state: 'wait' | 'hold' | 'ok' | 'void'; ok_at: number; items: string | null }
export interface CtvMonth { month: string; orders: number; revenue: number; revenue_done: number; commission: number; cancelled: number }
export interface CtvPayout { id: number; amount: number; note: string; created_at: string }
export interface CtvReport { stats: CtvStats; months: CtvMonth[]; orders: CtvOrder[]; payouts: CtvPayout[] }
export interface CtvConf { on: boolean; rate: number; cookie_days: number; hold_days: number; min_payout: number; self: boolean; terms?: string }
export interface CtvBankOpt { value: string; label: string }

/** Trạng thái hồ sơ: [nhãn, lớp màu của .badge]. */
export const CTV_STATUS: Record<string, [string, string]> = { pending: ['Chờ duyệt', 'new'], active: ['Hoạt động', 'done'], paused: ['Tạm dừng', ''], rejected: ['Từ chối', 'cancelled'] }

export const pct = (bp: number) => `${(bp / 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`
/** Ô nhập % → phần vạn. Trống = -1 (theo mức chung), sai = null. */
export function parsePct(s: string): number | null {
  const t = s.trim().replace('%', '').replace(',', '.')
  if (!t) return -1
  const n = Math.round(Number(t) * 100)
  return Number.isFinite(n) && n >= 0 && n <= 5000 ? n : null
}
export const pctInput = (bp: number) => (bp < 0 ? '' : String(bp / 100).replace('.', ','))

export const bankLabel = (b: string) => (/^\d{6}$/.test(b) ? bankName(b) : b)
export const monthLabel = (m: string) => `Tháng ${Number(m.slice(5))}/${m.slice(0, 4)}`
export const viDay = (s: string | number) => new Date(typeof s === 'number' ? s * 1000 : s).toLocaleDateString('vi-VN')

/** Trạng thái hoa hồng của một đơn: [nhãn, kiểu]. */
export function ctvState(o: CtvOrder): [string, 'ok' | 'wait' | 'bad'] {
  switch (o.state) {
    case 'ok': return ['Được trả', 'ok']
    case 'hold': return [`Được trả từ ${viDay(o.ok_at)}`, 'wait']
    case 'void': return ['Đơn đã huỷ', 'bad']
    default: return ['Chờ đơn hoàn tất', 'wait']
  }
}
