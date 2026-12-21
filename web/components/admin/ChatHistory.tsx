'use client'

// Lịch sử trò chuyện với trợ lý AI, gom theo cuộc (sid). Bấm một cuộc để xem lại dạng khung chat.

import { useCallback, useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

interface Sess { k: string; first_at: string; last_at: string; n: number; handoff: number; cost: number; errors: number; question: string; path: string; ip: string }
interface Turn { id: number; question: string; answer: string; path: string; model: string; tokens_in: number; tokens_out: number; cost: number; error: string; ms: number; handoff: number; created_at: string }

const MARK = '[[LIEN_HE]]'
const when = (s: string) => { const d = new Date(s); return isNaN(+d) ? s : d.toLocaleString('vi-VN', { hour12: false, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }
const ago = (s: string) => {
  const m = Math.round((Date.now() - new Date(s).getTime()) / 60000)
  if (isNaN(m)) return ''
  if (m < 1) return 'vừa xong'
  if (m < 60) return `${m} phút trước`
  if (m < 1440) return `${Math.round(m / 60)} giờ trước`
  return `${Math.round(m / 1440)} ngày trước`
}
const usd = (n: number) => (n === 0 ? '$0' : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(3)}`)

export default function ChatHistory({ rate, onChanged }: { rate: number; onChanged: () => void }) {
  const { confirm, toast } = useUi()
  const [rows, setRows] = useState<Sess[] | null>(null)
  const [more, setMore] = useState(false)
  const [counts, setCounts] = useState({ total: 0, handoffs: 0 })
  const [q, setQ] = useState('')
  const [qq, setQq] = useState('')
  const [onlyHandoff, setOnlyHandoff] = useState(false)
  const [tests, setTests] = useState(false)
  const [openK, setOpenK] = useState<string | null>(null)
  const [turns, setTurns] = useState<Record<string, Turn[]>>({})

  const params = useCallback((off: number) => {
    const p = new URLSearchParams({ offset: String(off) })
    if (qq) p.set('q', qq)
    if (onlyHandoff) p.set('handoff', '1')
    if (tests) p.set('tests', '1')
    return p.toString()
  }, [qq, onlyHandoff, tests])

  const load = useCallback((append = false, off = 0) => {
    call<{ rows: Sess[]; more: boolean; total: number; handoffs: number }>(`/api/admin/chat/sessions?${params(off)}`, { admin: true })
      .then((r) => { setRows((p) => (append && p ? [...p, ...r.rows] : r.rows)); setMore(r.more); setCounts({ total: r.total, handoffs: r.handoffs }) })
      .catch((e) => { toast('warn', e.message); setRows([]) })
  }, [params, toast])
  useEffect(() => { load() }, [load])
  useEffect(() => { const t = setTimeout(() => setQq(q.trim()), 350); return () => clearTimeout(t) }, [q])

  async function toggle(k: string) {
    if (openK === k) { setOpenK(null); return }
    setOpenK(k)
    if (!turns[k]) {
      try {
        const r = await call<{ rows: Turn[] }>(`/api/admin/chat/sessions/${encodeURIComponent(k)}`, { admin: true })
        setTurns((p) => ({ ...p, [k]: r.rows }))
      } catch (e) { toast('warn', (e as Error).message) }
    }
  }
  async function del(k: string) {
    if (!(await confirm({ title: 'Xoá cuộc trò chuyện này?', ok: 'Xoá', danger: true }))) return
    await call(`/api/admin/chat/sessions/${encodeURIComponent(k)}`, { method: 'DELETE', admin: true })
    setRows((p) => p?.filter((x) => x.k !== k) ?? null); setOpenK(null); onChanged()
  }
  async function clearAll() {
    if (!(await confirm({ title: 'Xoá toàn bộ lịch sử trò chuyện?', text: 'Không khôi phục được. Thống kê chi phí cũng được tính lại từ đầu.', ok: 'Xoá tất cả', danger: true }))) return
    await call('/api/admin/chat/logs', { method: 'DELETE', admin: true }); setTurns({}); load(); onChanged()
  }

  return (
    <div className="card adm-form ch">
      <div className="adm-card-h">
        <h3>Lịch sử trò chuyện <small className="hint">· {counts.total.toLocaleString('vi-VN')} cuộc</small></h3>
        <span className="ai-row">
          <button type="button" className="btn btn-sm" onClick={() => { setTurns({}); load() }}><Icon n="refresh" />Tải lại</button>
          {counts.total > 0 && <button type="button" className="btn btn-sm btn-danger" onClick={clearAll}><Icon n="trash" />Xoá tất cả</button>}
        </span>
      </div>
      <div className="ch-bar">
        <input type="search" placeholder="Tìm trong câu hỏi và câu trả lời…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm trong lịch sử" />
        <div className="adm-seg" role="group" aria-label="Lọc">
          <button type="button" className={!onlyHandoff ? 'on' : ''} aria-pressed={!onlyHandoff} onClick={() => setOnlyHandoff(false)}>Tất cả</button>
          <button type="button" className={onlyHandoff ? 'on' : ''} aria-pressed={onlyHandoff} onClick={() => setOnlyHandoff(true)}>Cần nhân viên{counts.handoffs > 0 && <b className="ch-n">{counts.handoffs}</b>}</button>
        </div>
        <label className="ai-check"><input type="checkbox" checked={tests} onChange={(e) => setTests(e.target.checked)} />Gồm lượt thử của admin</label>
      </div>
      {!rows && <Skeleton rows={4} />}
      {rows && rows.length === 0 && <p className="hint">{qq || onlyHandoff ? 'Không có cuộc trò chuyện nào khớp.' : 'Chưa có cuộc trò chuyện nào.'}</p>}
      {rows && rows.length > 0 && (
        <ul className="ch-list">
          {rows.map((s) => (
            <li key={s.k} className={`${openK === s.k ? 'open' : ''}${s.handoff ? ' ho' : ''}`}>
              <button type="button" className="ch-row" aria-expanded={openK === s.k} onClick={() => toggle(s.k)}>
                <span className="ch-q">{s.question || '(trống)'}</span>
                <span className="ch-tags">
                  {s.handoff ? <span className="badge new">Cần nhân viên</span> : null}
                  {s.errors ? <span className="badge err">{s.errors} lỗi</span> : null}
                </span>
                <span className="ch-meta">
                  <span title={when(s.last_at)}>{ago(s.last_at)}</span> · {s.n} câu hỏi{s.path && <> · {s.path}</>} · {usd(s.cost)}{s.ip && <> · khách #{s.ip.slice(0, 6)}</>}
                </span>
              </button>
              {openK === s.k && (
                <div className="ch-thread">
                  {!turns[s.k] && <Skeleton rows={2} />}
                  {turns[s.k]?.map((t) => (
                    <div key={t.id} className="ch-turn">
                      <div className="ch-time">{when(t.created_at)}{t.path && <> · {t.path}</>}</div>
                      <div className="ch-me">{t.question}</div>
                      {t.answer && <div className="ch-bot">{t.answer.split(MARK).join('').trim()}</div>}
                      {t.answer.includes(MARK) && <div className="ch-ho"><Icon n="ext" />AI đã mời khách chat với nhân viên qua Messenger</div>}
                      {t.error && <div className="ch-err"><Icon n="alert" />{t.error}</div>}
                      <div className="ch-stat">{t.model} · {t.tokens_in.toLocaleString('vi-VN')} → {t.tokens_out.toLocaleString('vi-VN')} token · {usd(t.cost)} ≈ {Math.round(t.cost * rate).toLocaleString('vi-VN')} đ · {(t.ms / 1000).toFixed(1)} giây</div>
                    </div>
                  ))}
                  {turns[s.k] && <div className="ai-row ch-actions">
                    <span className="hint">Bắt đầu {when(s.first_at)}</span><span className="sp" />
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => del(s.k)}><Icon n="trash" />Xoá cuộc này</button>
                  </div>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {more && rows && <button type="button" className="btn btn-sm ch-more" onClick={() => load(true, rows.length)}>Xem thêm</button>}
    </div>
  )
}
