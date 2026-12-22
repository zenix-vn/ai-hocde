'use client'

import { useEffect, useMemo, useState } from 'react'
import { call } from '@/lib/client-api'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import ChatHistory from '@/components/admin/ChatHistory'

interface Stat { n: number; cost: number }
interface Cfg {
  enabled: string; model: string; name: string; greeting: string; suggest: string; prompt: string
  max_tokens: string; ip_daily: string; budget_day: string; usd_vnd: string; human_url: string; human_label: string; teaser: string
  key_set: boolean; key_hint?: string; ready: boolean; prompt_tokens: number; prompt_chars: number
  stats: { today: Stat; d7: Stat; d30: Stat; errors7: number }
  tasks: Task[]
}
interface Task { key: string; title: string; desc: string; kind: 'text' | 'image'; hint: string; model: string; effective: string }
interface Model { id: string; name: string; in: number; out: number; ctx: number; free: boolean; created: number; text?: boolean; vision?: boolean; image?: boolean }
interface KeyInfo { label?: string; usage?: number; usage_daily?: number; usage_monthly?: number; limit?: number | null; limit_remaining?: number | null; is_free_tier?: boolean }

const OUT_TOKENS = 350 // ước lượng độ dài một câu trả lời
const HISTORY_TOKENS = 500 // vài lượt hỏi đáp trước đó
// ước lượng token vào / ra cho một lượt của từng chức năng (để so giá)
const TASK_TOKENS: Record<string, [number, number, string]> = {
  build: [0, 1200, 'lượt gợi ý'], write: [1500, 3000, 'bài nháp'], taobao: [2500, 2500, 'sản phẩm'], image: [1500, 1300, 'ảnh'],
}

const usd = (n: number) => (n === 0 ? '$0' : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(n < 1 ? 3 : 2)}`)
const vnd = (n: number) => `${Math.round(n).toLocaleString('vi-VN')} đ`
const per1m = (n: number) => (n === 0 ? 'Miễn phí' : `$${n < 1 ? n.toFixed(3).replace(/0+$/, '').replace(/\.$/, '') : n.toFixed(2)}`)
const ctxK = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : `${Math.round(n / 1000)}K`)

export default function ChatAdmin() {
  const { toast, confirm } = useUi()
  const [c, setC] = useState<Cfg | null>(null)
  const [err, setErr] = useState('')
  const [key, setKey] = useState('')
  const [keyInfo, setKeyInfo] = useState<KeyInfo | null>(null)
  const [models, setModels] = useState<Model[] | null>(null)
  const [mErr, setMErr] = useState('')
  const [q, setQ] = useState('')
  const [onlyFree, setOnlyFree] = useState(false)
  const [sort, setSort] = useState<'cost' | 'new' | 'name'>('cost')
  const [showAll, setShowAll] = useState(false)
  const [saving, setSaving] = useState(false)
  const [test, setTest] = useState('Kit nào phù hợp cho người mới bắt đầu?')
  const [testRes, setTestRes] = useState<{ answer: string; tokens_in: number; tokens_out: number; cost: number; ms: number; model: string } | null>(null)
  const [testing, setTesting] = useState(false)
  const [histRev, setHistRev] = useState(0)
  const [ctxText, setCtxText] = useState<string | null>(null)
  const [pickFor, setPickFor] = useState('chat')
  const [tm, setTm] = useState<Record<string, string>>({})

  const load = () => call<Cfg>('/api/admin/chat', { admin: true })
    .then((x) => { setC(x); setTm(Object.fromEntries((x.tasks ?? []).filter((t) => t.key !== 'chat').map((t) => [t.key, t.model]))) })
    .catch((e) => setErr(e.message))
  const loadLogs = () => setHistRev((x) => x + 1)
  const loadModels = (refresh = false) => {
    setMErr('')
    call<{ models: Model[] }>(`/api/admin/chat/models${refresh ? '?refresh=1' : ''}`, { admin: true })
      .then((r) => setModels(r.models)).catch((e) => setMErr(e.message))
  }
  useEffect(() => { load(); loadModels() }, [])

  const rate = Number(c?.usd_vnd) || 26000
  const inTok = (c?.prompt_tokens ?? 3000) + HISTORY_TOKENS
  const perAnswer = (m: Model) => (inTok * m.in + OUT_TOKENS * m.out) / 1e6
  const perUse = (m: Model, task: string) => {
    if (task === 'chat') return perAnswer(m)
    const [i, o] = TASK_TOKENS[task] ?? [2000, 1000]
    return ((i || (c?.prompt_tokens ?? 3000) + 800) * m.in + o * m.out) / 1e6
  }
  const tasks = c?.tasks ?? []
  const target = tasks.find((t) => t.key === pickFor) ?? tasks[0]
  const kind = target?.kind ?? 'text'
  const pickedId = pickFor === 'chat' ? c?.model ?? '' : tm[pickFor] ?? ''

  const shown = useMemo(() => {
    if (!models) return []
    const s = q.trim().toLowerCase()
    let l = models.filter((m) => (kind === 'image' ? m.image && m.vision !== false : m.text !== false) && (!onlyFree || m.free) && (!s || m.id.toLowerCase().includes(s) || m.name.toLowerCase().includes(s)))
    l = [...l].sort((a, b) => sort === 'cost' ? perUse(a, pickFor) - perUse(b, pickFor) || a.name.localeCompare(b.name) : sort === 'new' ? b.created - a.created : a.name.localeCompare(b.name))
    return l
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [models, q, onlyFree, sort, inTok, kind, pickFor])

  if (!c) return <><div className="adm-head"><h1>Trợ lý AI</h1></div>{err ? <p className="adm-empty">{err}</p> : <Skeleton rows={4} />}</>
  const set = (k: keyof Cfg, v: string) => setC({ ...c, [k]: v })

  async function save(extra: Record<string, unknown> = {}) {
    if (!c) return
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        enabled: c.enabled, model: c.model, name: c.name, greeting: c.greeting, suggest: c.suggest, prompt: c.prompt,
        max_tokens: c.max_tokens, ip_daily: c.ip_daily, budget_day: c.budget_day, usd_vnd: c.usd_vnd,
        human_url: c.human_url, human_label: c.human_label, teaser: c.teaser, task_models: tm, ...extra,
      }
      if (key.trim()) body.key = key.trim()
      const r = await call<{ warn?: string }>('/api/admin/chat', { method: 'PUT', json: body, admin: true })
      setKey('')
      toast(r.warn ? 'warn' : 'ok', r.warn ?? 'Đã lưu trợ lý AI.')
      await load()
    } catch (e) { toast('warn', (e as Error).message) } finally { setSaving(false) }
  }
  async function checkKey() {
    setKeyInfo(null)
    try { setKeyInfo(await call<KeyInfo>('/api/admin/chat/key', { admin: true })) } catch (e) { toast('warn', (e as Error).message) }
  }
  async function clearKey() {
    if (!(await confirm({ title: 'Xoá API key?', text: 'Trợ lý AI sẽ ngừng hoạt động trên site cho tới khi nhập key mới.', ok: 'Xoá key', danger: true }))) return
    await save({ clear_key: true }); setKeyInfo(null)
  }
  async function runTest() {
    setTesting(true); setTestRes(null)
    try {
      setTestRes(await call('/api/admin/chat/test', { method: 'POST', json: { question: test }, admin: true }))
      loadLogs(); load()
    } catch (e) { toast('warn', (e as Error).message) } finally { setTesting(false) }
  }
  const status = c.ready ? <span className="badge on">Đang hiện trên site</span>
    : c.enabled === '1' ? <span className="badge new">Bật nhưng thiếu {!c.key_set ? 'API key' : 'model'}</span>
    : <span className="badge">Đang tắt</span>
  const stat = (label: string, s: Stat) => (
    <div className="adm-stat"><span className="ic"><Icon n="bot" /></span>
      <span><b>{s.n.toLocaleString('vi-VN')} câu</b><span>{label} · {usd(s.cost)} ≈ {vnd(s.cost * rate)}</span></span></div>
  )

  return (
    <>
      <div className="adm-head"><h1>Trợ lý AI</h1>{status}<span className="sp" />
        <span className="sub">Bong bóng chat ở góc phải site, trả lời bằng model qua OpenRouter.</span></div>

      <div className="adm-stats">
        {stat('Hôm nay', c.stats.today)}
        {stat('7 ngày', c.stats.d7)}
        {stat('30 ngày', c.stats.d30)}
        <div className={`adm-stat ${c.stats.errors7 ? 'warn' : 'ok'}`}><span className="ic"><Icon n="alert" /></span>
          <span><b>{c.stats.errors7}</b><span>lỗi trong 7 ngày</span></span></div>
      </div>

      <div className="adm-cols ai-cols">
        <div className="card adm-form">
          <div className="adm-card-h"><h3>Kết nối OpenRouter</h3>
            <a className="btn btn-ghost btn-sm" href="https://openrouter.ai/settings/keys" target="_blank" rel="noreferrer">Tạo key <Icon n="ext" /></a></div>
          <label>API key
            <input type="password" autoComplete="off" spellCheck={false} placeholder={c.key_set ? `Đã lưu key ${c.key_hint ?? ''} — nhập key mới để thay` : 'sk-or-v1-…'} value={key} onChange={(e) => setKey(e.target.value)} />
          </label>
          <p className="hint">Key chỉ lưu trên máy chủ, không bao giờ gửi về trình duyệt. Nên đặt hạn mức chi tiêu (credit limit) cho key ngay trên OpenRouter.</p>
          <div className="ai-row">
            <button type="button" className="btn btn-primary btn-sm" disabled={!key.trim() || saving} onClick={() => save()}><Icon n="save" />Lưu key</button>
            <button type="button" className="btn btn-sm" disabled={!c.key_set} onClick={checkKey}><Icon n="key" />Kiểm tra key</button>
            {c.key_set && <button type="button" className="btn btn-sm btn-danger" onClick={clearKey}><Icon n="trash" />Xoá key</button>}
          </div>
          {keyInfo && (
            <dl className="ai-kv">
              {keyInfo.label && <><dt>Tên key</dt><dd>{keyInfo.label}</dd></>}
              <dt>Đã dùng</dt><dd>{usd(keyInfo.usage ?? 0)} {keyInfo.usage_daily != null && <small>· hôm nay {usd(keyInfo.usage_daily)}</small>}</dd>
              <dt>Hạn mức</dt><dd>{keyInfo.limit == null ? 'Không giới hạn' : `${usd(keyInfo.limit)} · còn ${usd(keyInfo.limit_remaining ?? 0)}`}</dd>
              {keyInfo.is_free_tier && <><dt>Gói</dt><dd>Miễn phí (chưa nạp credit — giới hạn số lượt/ngày)</dd></>}
            </dl>
          )}
        </div>

        <div className="card adm-form">
          <h3>Giới hạn & chi phí</h3>
          <div className="adm-form-grid">
            <label>Ngân sách mỗi ngày (USD)<input type="text" inputMode="decimal" value={c.budget_day} onChange={(e) => set('budget_day', e.target.value)} />
              <small className="hint">Vượt mức → trợ lý tạm nghỉ tới 0h. 0 = không giới hạn.</small></label>
            <label>Số câu hỏi / khách / ngày<input type="text" inputMode="numeric" value={c.ip_daily} onChange={(e) => set('ip_daily', e.target.value)} />
              <small className="hint">Tính theo IP. 0 = không giới hạn.</small></label>
            <label>Độ dài trả lời tối đa (token)<input type="text" inputMode="numeric" value={c.max_tokens} onChange={(e) => set('max_tokens', e.target.value)} /></label>
            <label>Tỷ giá USD → VND<input type="text" inputMode="numeric" value={c.usd_vnd} onChange={(e) => set('usd_vnd', e.target.value)} /></label>
          </div>
        </div>
      </div>

      <div className="card adm-form" id="models">
        <div className="adm-card-h"><h3>Model theo chức năng</h3>
          <button type="button" className="btn btn-sm" onClick={() => loadModels(true)}><Icon n="refresh" />Tải lại giá</button></div>
        <p className="hint" style={{ marginTop: 0 }}>Mỗi chức năng dùng model riêng để cân bằng tốc độ, chất lượng và chi phí. Để trống = dùng model của trợ lý chat. Giá OpenRouter tính theo USD / 1 triệu token.</p>
        <div className="ai-tasks" role="tablist" aria-label="Chọn chức năng để đổi model">
          {tasks.map((t) => {
            const id = t.key === 'chat' ? c.model : tm[t.key] ?? ''
            const eff = id || (t.kind === 'image' ? '' : c.model)
            const m = models?.find((x) => x.id === eff)
            return (
              <button key={t.key} type="button" role="tab" aria-selected={pickFor === t.key} className={`ai-task${pickFor === t.key ? ' on' : ''}${!eff ? ' miss' : ''}`} onClick={() => setPickFor(t.key)}>
                <b>{t.title}</b>
                <span className="d">{t.desc}</span>
                <span className="m">{eff ? <>{m?.name ?? eff}{!id && t.key !== 'chat' && <em> · theo model chat</em>}</> : <em>Chưa chọn model</em>}</span>
                {m && <span className="p">{m.free ? 'Miễn phí' : `≈ ${vnd(perUse(m, t.key) * rate)} / ${t.key === 'chat' ? 'câu' : TASK_TOKENS[t.key]?.[2] ?? 'lượt'}`}</span>}
              </button>
            )
          })}
        </div>

        {target && (
          <div className="ai-pick">
            <div className="adm-card-h"><h3 style={{ fontSize: '.95rem' }}>Chọn model cho: {target.title}</h3>
              {pickFor !== 'chat' && pickedId && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setTm({ ...tm, [pickFor]: '' })}>{target.kind === 'image' ? 'Bỏ chọn' : 'Dùng model chat'}</button>}</div>
            <p className="hint" style={{ marginTop: 0 }}>{target.hint}
              {pickFor === 'chat' && <> Mỗi câu hỏi gửi kèm dữ liệu website ≈ <b>{c.prompt_tokens.toLocaleString('vi-VN')}</b> token (<button type="button" className="linkish" onClick={() => call<{ text: string }>('/api/admin/chat/context', { admin: true }).then((r) => setCtxText(r.text))}>xem dữ liệu AI đang dùng</button>), nên giá “vào” quan trọng hơn.</>}
              {kind === 'image' && <> Danh sách chỉ hiện model đọc và xuất được ảnh.</>}
            </p>
            <div className="ai-filter">
              <input type="search" placeholder={kind === 'image' ? 'Tìm model: gemini image, gpt image…' : 'Tìm model: gemini, gpt, claude, deepseek, qwen…'} value={q} onChange={(e) => { setQ(e.target.value); setShowAll(false) }} />
              <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sắp xếp">
                <option value="cost">Rẻ nhất trước</option><option value="new">Mới nhất trước</option><option value="name">Theo tên</option>
              </select>
              <label className="ai-check"><input type="checkbox" checked={onlyFree} onChange={(e) => setOnlyFree(e.target.checked)} />Chỉ model miễn phí</label>
            </div>
            {mErr && <p className="hint warn">{mErr}</p>}
            {!models && !mErr && <Skeleton rows={3} />}
            {models && (
              <div className="ai-models" role="radiogroup" aria-label={`Model cho ${target.title}`}>
                <div className="ai-m head"><span /><span>Model</span><span>Vào / 1M</span><span>Ra / 1M</span><span>Ngữ cảnh</span><span>≈ mỗi {pickFor === 'chat' ? 'câu' : TASK_TOKENS[pickFor]?.[2] ?? 'lượt'}</span></div>
                {(showAll ? shown : shown.slice(0, 40)).map((m) => (
                  <label key={m.id} className={`ai-m${m.id === pickedId ? ' on' : ''}`}>
                    <input type="radio" name={`model-${pickFor}`} checked={m.id === pickedId} onChange={() => (pickFor === 'chat' ? set('model', m.id) : setTm({ ...tm, [pickFor]: m.id }))} />
                    <span className="nm"><b>{m.name}</b><code>{m.id}</code></span>
                    <span>{per1m(m.in)}</span><span>{per1m(m.out)}</span><span>{ctxK(m.ctx)}</span>
                    <span className="est">{m.free ? 'Miễn phí' : vnd(perUse(m, pickFor) * rate)}</span>
                  </label>
                ))}
                {shown.length === 0 && <p className="hint">Không có model khớp.</p>}
                {!showAll && shown.length > 40 && <button type="button" className="btn btn-sm ai-more" onClick={() => setShowAll(true)}>Xem tất cả {shown.length} model</button>}
              </div>
            )}
            <p className="hint">Chọn xong bấm <b>Lưu cài đặt trợ lý</b> bên dưới. Model miễn phí thường bị giới hạn lượt và có thể chậm hoặc lỗi giờ cao điểm.</p>
          </div>
        )}
      </div>

      <div className="card adm-form">
        <h3>Nội dung trợ lý</h3>
        <label className="ai-check big"><input type="checkbox" checked={c.enabled === '1'} onChange={(e) => set('enabled', e.target.checked ? '1' : '0')} />Hiện bong bóng trợ lý AI trên site</label>
        <div className="adm-form-grid">
          <label>Tên trợ lý<input type="text" value={c.name} onChange={(e) => set('name', e.target.value)} /></label>
          <label>Lời chào<textarea rows={2} value={c.greeting} onChange={(e) => set('greeting', e.target.value)} /></label>
        </div>
        <label>Câu hỏi gợi ý (mỗi dòng một câu, hiện dưới lời chào)<textarea rows={3} value={c.suggest} onChange={(e) => set('suggest', e.target.value)} /></label>
        <label>Thẻ chào hiện cạnh bong bóng (sau 5 giây, mỗi phiên một lần; để trống = không hiện)<textarea rows={2} value={c.teaser} onChange={(e) => set('teaser', e.target.value)} /></label>
        <div className="adm-form-grid">
          <label>Link hỗ trợ trực tiếp (nhân viên)
            <input type="text" placeholder="https://m.me/Zin100Authentic" value={c.human_url} onChange={(e) => set('human_url', e.target.value)} />
            <small className="hint">Link Messenger của fanpage: <code>https://m.me/&lt;tên-trang&gt;</code> (mở thẳng khung chat). Khách đòi gặp nhân viên hoặc AI không giải quyết được → hiện nút này. Để trống = tắt.</small></label>
          <label>Chữ trên nút<input type="text" value={c.human_label} onChange={(e) => set('human_label', e.target.value)} /></label>
        </div>
        <label>Hướng dẫn thêm cho AI (tuỳ chọn)
          <textarea rows={5} placeholder={'VD: Giờ làm việc 8h–21h. Giao hàng nội thành Hà Nội trong ngày. Khi khách hỏi bảo hành thì trả lời: …'} value={c.prompt} onChange={(e) => set('prompt', e.target.value)} />
          <small className="hint">AI đã tự biết sản phẩm, giá, tồn kho, phân loại, mạch, firmware, hỏi đáp và các trang hướng dẫn (cập nhật mỗi phút). Ở đây chỉ cần thêm điều chưa có trên site.</small>
        </label>
      </div>

      <div className="form-actions" style={{ margin: '0 0 18px', padding: 0, background: 'none', position: 'static' }}>
        <button className="btn btn-primary" disabled={saving} onClick={() => save()}><Icon n="save" />{saving ? 'Đang lưu…' : 'Lưu cài đặt trợ lý'}</button>
      </div>

      <div className="card adm-form">
        <h3>Thử trợ lý</h3>
        <p className="hint" style={{ marginTop: 0 }}>Dùng model và cài đặt đã <b>lưu</b>. Lượt thử được ghi vào lịch sử và tính chi phí.</p>
        <div className="ai-row">
          <input type="text" value={test} onChange={(e) => setTest(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') runTest() }} style={{ flex: 1 }} />
          <button type="button" className="btn btn-primary" disabled={testing || !c.key_set || !test.trim()} onClick={runTest}>{testing ? 'Đang hỏi…' : 'Hỏi thử'}</button>
        </div>
        {testRes && (
          <div className="ai-test">
            <div className="ai-answer">{testRes.answer}</div>
            <small className="hint">{testRes.model} · {testRes.tokens_in.toLocaleString('vi-VN')} token vào, {testRes.tokens_out.toLocaleString('vi-VN')} ra · {usd(testRes.cost)} ≈ {vnd(testRes.cost * rate)} · {(testRes.ms / 1000).toFixed(1)} giây</small>
          </div>
        )}
      </div>

      <ChatHistory key={histRev} rate={rate} onChanged={load} />

      {ctxText !== null && (
        <div className="adm-modal" role="dialog" aria-modal="true" aria-label="Dữ liệu AI đang dùng" onClick={(e) => { if (e.target === e.currentTarget) setCtxText(null) }}>
          <div className="adm-dialog ai-ctx">
            <div className="adm-card-h"><h3>Dữ liệu AI đang dùng</h3><button type="button" className="btn btn-sm" onClick={() => setCtxText(null)}><Icon n="x" />Đóng</button></div>
            <pre>{ctxText}</pre>
          </div>
        </div>
      )}
    </>
  )
}
