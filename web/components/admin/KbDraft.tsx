'use client'

import { useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, useUi } from './ui'
import type { Field, Values } from './Form'

type Out = { patch: Values; model: string; tokens: number; cost_usd: number; cost_vnd: number }

const HINT: Record<string, { topic: string; notes: string }> = {
  articles: { topic: 'VD: Cách dùng relay với ESP32 an toàn cho người mới', notes: 'Ý chính muốn có, sơ đồ chân thực tế, sản phẩm shop nên nhắc…' },
  parts: { topic: 'VD: Cảm biến khoảng cách laser VL53L0X', notes: 'Thông số đúng của hàng bạn bán, giá nhập tham khảo, lỗi khách hay gặp…' },
  builds: { topic: 'VD: Đèn ngủ tự bật khi có người, dùng ESP32-C3 + PIR + vòng LED', notes: 'Linh kiện có sẵn ở shop, firmware dùng, chân GPIO đã thử…' },
}

/** AI soạn nháp (bài viết / linh kiện / công thức): điền vào form, admin xem lại rồi mới bấm Lưu. */
export function KbDraft({ res, fields, values, isNew, onApply }: { res: string; fields: Field[]; values: Values; isNew: boolean; onApply: (patch: Values) => void }) {
  const { toast } = useUi()
  const [open, setOpen] = useState(isNew)
  const [topic, setTopic] = useState('')
  const [notes, setNotes] = useState('')
  const [useCur, setUseCur] = useState(!isNew)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<{ n: number; info: string; undo: Values } | null>(null)
  const h = HINT[res] ?? HINT.articles
  const title = String(values.title ?? values.name ?? '')

  async function run() {
    const t = (topic || title).trim()
    if (t.length < 4) { toast('warn', 'Nhập chủ đề cho AI.'); return }
    setBusy(true); setDone(null)
    try {
      const names = new Set(fields.map((f) => f.name))
      const current: Values = {}
      if (useCur) for (const [k, v] of Object.entries(values)) if (names.has(k) && v !== '' && v != null) current[k] = v
      const r = await call<Out>('/api/admin/kb/draft', { method: 'POST', admin: true, json: { res, topic: t, notes, current } })
      const patch: Values = {}
      for (const [k, v] of Object.entries(r.patch)) {
        if (!names.has(k)) continue
        if (k === 'slug' && !isNew && String(values.slug ?? '')) continue // không tự đổi đường dẫn đã đăng
        if (v === '' && String(values[k] ?? '') !== '') continue // AI bỏ trống thì giữ giá trị cũ
        patch[k] = v
      }
      const undo: Values = {}
      for (const k of Object.keys(patch)) undo[k] = values[k] ?? ''
      onApply(patch)
      const cost = r.cost_vnd > 0 ? ` · ~${r.cost_vnd.toLocaleString('vi-VN')} đ` : ''
      setDone({ n: Object.keys(patch).length, info: `${r.model} · ${r.tokens.toLocaleString('vi-VN')} token${cost}`, undo })
    } catch (e) { toast('warn', (e as Error).message) }
    setBusy(false)
  }

  return (
    <div className="card adm-form kb-draft">
      <button type="button" className="kb-draft-h" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon n="bot" /><b>Soạn nháp bằng AI</b><span className="muted">AI viết vào các ô bên dưới — bạn sửa lại cho đúng rồi mới Lưu</span>
        <span className="sp" />{open ? '−' : '+'}
      </button>
      {open && (
        <div className="kb-draft-b">
          <label>Chủ đề / yêu cầu
            <input type="text" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={title || h.topic} maxLength={300} />
          </label>
          <label>Ghi chú cho AI (không bắt buộc)
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={h.notes} maxLength={3000} />
          </label>
          <label className="check"><input type="checkbox" checked={useCur} onChange={(e) => setUseCur(e.target.checked)} /> Dựa trên nội dung đang có trong form (viết lại, bổ sung)</label>
          <div className="form-actions">
            <button type="button" className="btn btn-primary" disabled={busy} onClick={run}><Icon n="bot" />{busy ? 'AI đang viết… (30–90 giây)' : 'Soạn nháp'}</button>
            {done && <>
              <span className="muted">Đã điền {done.n} ô · {done.info}</span>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { onApply(done.undo); setDone(null) }}>Hoàn tác</button>
            </>}
          </div>
          <small className="help">Nội dung AI có thể sai thông số — luôn đối chiếu datasheet/thực tế trước khi bật &quot;Hiện&quot;. Chi phí tính vào ngân sách Trợ lý AI.</small>
        </div>
      )}
    </div>
  )
}
