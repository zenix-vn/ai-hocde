'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { formatVnd } from '@/lib/text'
import { useUi } from './ui'

interface S { ctv_id: number; via: string; base: number; commission: number; state: string; options: { id: number; name: string; code: string }[] }
const STATE: Record<string, string> = { wait: 'chờ đơn hoàn tất', hold: 'đang giữ', ok: 'được trả', void: 'đơn đã huỷ' }

/** Đơn này tính cho cộng tác viên nào; gán tay khi khách đặt qua điện thoại/Zalo. Chưa có cộng tác viên nào thì ẩn. */
export function CtvPanel({ id }: { id: string }) {
  const [s, setS] = useState<S | null>(null)
  const { toast, confirm } = useUi()
  useEffect(() => { call<S>(`/api/admin/ctv/order/${id}`, { admin: true }).then(setS).catch(() => {}) }, [id])
  if (!s || (!s.ctv_id && s.options.length === 0)) return null
  async function set(v: number) {
    const who = s!.options.find((o) => o.id === v)?.name
    if (s!.ctv_id && !(await confirm({ title: v ? `Chuyển đơn này cho ${who}?` : 'Bỏ cộng tác viên khỏi đơn này?', text: `Hoa hồng ${formatVnd(s!.commission)} của người hiện tại sẽ bị trừ.`, ok: 'Đồng ý' }))) return
    try { setS(await call<S>(`/api/admin/ctv/order/${id}`, { method: 'PUT', json: { ctv_id: v }, admin: true })); toast('ok', v ? `Đã tính đơn cho ${who}.` : 'Đã bỏ cộng tác viên.') }
    catch (e) { toast('warn', (e as Error).message) }
  }
  return (
    <div className="dep-panel">
      <div className="dep-top"><b>Cộng tác viên</b>{s.ctv_id > 0 && <Link href={`/admin/cong-tac-vien/${s.ctv_id}`}>Xem</Link>}</div>
      <select value={s.ctv_id} onChange={(e) => set(Number(e.target.value))} aria-label="Cộng tác viên của đơn">
        <option value={0}>Không có</option>
        {s.options.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.code})</option>)}
      </select>
      {s.ctv_id > 0 && <p className="muted small">Hoa hồng <b>{formatVnd(s.commission)}</b> trên {formatVnd(s.base)} tiền hàng, {STATE[s.state] ?? s.state}.</p>}
    </div>
  )
}
