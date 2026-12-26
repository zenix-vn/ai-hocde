'use client'

import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, useUi } from './ui'

interface Item { id: number; to_admin: number; title: string; status: string; to_addr: string; error: string; created_at: string }
const LABEL: Record<string, string> = { sent: 'Đã gửi', pending: 'Đang chờ', failed: 'Lỗi' }

/** Cài đặt → Email thông báo: gửi thư thử và xem các thư gần đây (server/mail.go). */
export function MailPanel({ to: initial }: { to: string }) {
  const [to, setTo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [items, setItems] = useState<Item[]>([])
  const { toast } = useUi()
  const addr = to ?? initial

  const load = useCallback(() => { call<{ items: Item[] }>('/api/admin/mail', { admin: true }).then((d) => setItems(d.items)).catch(() => {}) }, [])
  useEffect(() => { load() }, [load])

  async function test() {
    setBusy(true)
    try {
      await call('/api/admin/mail/test', { method: 'POST', json: { to: addr }, admin: true })
      toast('ok', `Đã gửi thư thử tới ${addr}. Không thấy thì xem mục Spam.`)
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy(false)
  }
  async function retry(id: number) {
    try { await call(`/api/admin/mail/${id}/retry`, { method: 'POST', admin: true }); toast('ok', 'Sẽ gửi lại trong ít giây.'); load() } catch (e) { toast('warn', (e as Error).message) }
  }

  return (
    <>
      <h3 className="st-sec">Kiểm tra</h3>
      <div className="st-field">
        <div className="st-lab"><label htmlFor="mail-test">Gửi thư thử tới</label></div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input id="mail-test" type="email" value={addr} onChange={(e) => setTo(e.target.value)} placeholder="ban@gmail.com" style={{ flex: '1 1 220px' }} />
          <button type="button" className="btn btn-ghost" onClick={test} disabled={busy || !addr}>{busy ? 'Đang gửi…' : 'Gửi thư thử'}</button>
        </div>
        <p className="help">Dùng cấu hình đã lưu, nên hãy bấm Lưu thay đổi trước.</p>
      </div>
      <div className="st-field">
        <div className="st-lab"><b>Thư gần đây</b><button type="button" className="st-reset" onClick={load}><Icon n="undo" /><span className="t">Tải lại</span></button></div>
        {items.length === 0 ? <p className="help">Chưa có thư nào.</p> : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
            {items.map((m) => (
              <li key={m.id} style={{ overflowWrap: 'anywhere' }}>
                <b>{LABEL[m.status] ?? m.status}</b> · {m.title}
                <p className="help">{m.created_at.slice(0, 16).replace('T', ' ')} · {m.to_admin ? 'cửa hàng' : 'khách'}{m.to_addr ? ` · ${m.to_addr}` : ''}{m.error ? ` · ${m.error}` : ''}</p>
                {m.status === 'failed' && <button type="button" className="btn btn-ghost btn-sm" onClick={() => retry(m.id)}>Gửi lại</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
