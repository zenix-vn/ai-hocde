'use client'

// Bong bóng trợ lý AI: góc phải dưới, mở khung chat; câu trả lời stream từ /api/chat (NDJSON).
// Hội thoại giữ trong localStorage để chuyển trang / tải lại vẫn còn; nút "Cuộc trò chuyện mới" xoá đi.

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/Icon'
import { cleanPath } from '@/lib/ctv-link'
import { track } from '@/lib/ga'

interface Msg { role: 'user' | 'assistant'; content: string; error?: boolean; handoff?: boolean }
const KEY = 'aihd_chat_v1'
const MAX_KEEP = 40
const SEEN = 'aihd_chat_seen'      // đã từng mở trợ lý → thôi nhấp nháy
const TEASED = 'aihd_chat_teased'  // thẻ chào chỉ hiện một lần mỗi phiên
const MARK = '[[LIEN_HE]]'         // AI chèn khi khách cần nhân viên (server/chat.go handoffMark)
// khách tự đòi gặp người thật (giống reWantsHuman ở server)
const WANTS_HUMAN = /(nhân viên|người thật|người thực|tư vấn viên|admin|chủ shop|hỗ trợ trực tiếp|tư vấn trực tiếp|gặp người|nói chuyện với người|gọi điện|hotline|số điện thoại|zalo|messenger|fanpage|khiếu nại|real person|human|agent)/i
const clean = (t: string) => t.split(MARK).join('').replace(/\[\[[A-Z_]*$/, '').trimEnd()
const STEPS = ['Đang đọc câu hỏi', 'Đang tra thông tin sản phẩm & hướng dẫn', 'Đang soạn câu trả lời']

function newSid() {
  const a = new Uint8Array(12)
  crypto.getRandomValues(a)
  return Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('')
}

/* ── markdown tối giản → React (không dùng innerHTML) ── */
function safeHref(u: string): string | null {
  if (u.startsWith('/') && !u.startsWith('//')) return u
  try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : null } catch { return null }
}
function inline(text: string, onNav: () => void, key = ''): React.ReactNode[] {
  const out: React.ReactNode[] = []
  const re = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([^*\n]+)\*\*|`([^`\n]+)`|(https?:\/\/[^\s)<]+[^\s)<.,;:!?])/g
  let last = 0, m: RegExpExecArray | null, i = 0
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index))
    const k = `${key}-${i++}`
    if (m[1] !== undefined || m[5] !== undefined) {
      const label = m[1] ?? m[5]
      const href = safeHref(m[2] ?? m[5])
      if (!href) out.push(label)
      else if (href.startsWith('/')) out.push(<Link key={k} href={href} onClick={onNav}>{label}</Link>)
      else out.push(<a key={k} href={href} target="_blank" rel="noopener noreferrer nofollow">{label}</a>)
    } else if (m[3] !== undefined) out.push(<b key={k}>{m[3]}</b>)
    else if (m[4] !== undefined) out.push(<code key={k}>{m[4]}</code>)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}
function Rich({ text, onNav }: { text: string; onNav: () => void }) {
  const blocks: React.ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  let para: string[] = []
  const flushPara = () => {
    if (para.length) {
      const k = blocks.length
      blocks.push(<p key={k}>{para.map((l, i) => <Fragment key={i}>{i > 0 && <br />}{inline(l, onNav, `${k}.${i}`)}</Fragment>)}</p>)
      para = []
    }
  }
  const flushList = () => {
    if (list) {
      const k = blocks.length, L = list.ordered ? 'ol' : 'ul'
      blocks.push(<L key={k}>{list.items.map((it, i) => <li key={i}>{inline(it, onNav, `${k}.${i}`)}</li>)}</L>)
      list = null
    }
  }
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const ul = /^\s*[-*•]\s+(.*)$/.exec(line)
    const ol = /^\s*\d+[.)]\s+(.*)$/.exec(line)
    const h = /^#{1,4}\s+(.*)$/.exec(line)
    if (ul || ol) {
      flushPara()
      const ordered = !!ol
      if (!list || list.ordered !== ordered) { flushList(); list = { ordered, items: [] } }
      list.items.push((ul ?? ol)![1])
    } else if (!line.trim()) { flushPara(); flushList() }
    else if (h) { flushPara(); flushList(); blocks.push(<p key={blocks.length} className="cb-h">{inline(h[1].replace(/\*\*/g, ''), onNav, String(blocks.length))}</p>) }
    else { flushList(); para.push(line) }
  }
  flushPara(); flushList()
  return <>{blocks}</>
}

interface Props { name: string; greeting: string; suggest: string[]; humanUrl: string; humanLabel: string; teaser: string }

/** "Đang suy nghĩ": quả cầu xoay + dòng trạng thái đổi dần — hiện tới khi chữ đầu tiên về. */
function Thinking() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((x) => Math.min(x + 1, STEPS.length - 1)), 1500)
    return () => clearInterval(t)
  }, [])
  return (
    <span className="cb-think" role="status">
      <span className="cb-orb" aria-hidden="true"><i /></span>
      <span className="cb-think-t" key={i}>{STEPS[i]}<span className="cb-ell" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span></span>
    </span>
  )
}

function Handoff({ url, label, onClick }: { url: string; label: string; onClick: () => void }) {
  return (
    <a className="cb-handoff" href={url} target="_blank" rel="noopener noreferrer" onClick={onClick}>
      <span className="ic" aria-hidden="true"><Icon name="messenger" size={22} /></span>
      <span className="tx"><b>{label}</b><small>Nhắn tin trực tiếp qua Facebook Messenger</small></span>
      <Icon name="external" size={16} />
    </a>
  )
}

export default function ChatBubble({ name, greeting, suggest, humanUrl, humanLabel, teaser }: Props) {
  const [open, setOpen] = useState(false)
  const [msgs, setMsgs] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [ready, setReady] = useState(false)
  const [seen, setSeen] = useState(true)
  const [tease, setTease] = useState(false)
  const sid = useRef('')
  const abort = useRef<AbortController | null>(null)
  const logRef = useRef<HTMLDivElement>(null)
  const taRef = useRef<HTMLTextAreaElement>(null)
  const btnRef = useRef<HTMLButtonElement>(null)
  const pathname = cleanPath(usePathname() || '/')

  useEffect(() => {
    let hasMsgs = false
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null')
      if (s && Array.isArray(s.msgs)) {
        const l = s.msgs.filter((m: Msg) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
        setMsgs(l); hasMsgs = l.length > 0
      }
      sid.current = typeof s?.sid === 'string' ? s.sid : newSid()
      setSeen(localStorage.getItem(SEEN) === '1')
    } catch { sid.current = newSid() }
    setReady(true)
    // thẻ chào: sau 5 giây, mỗi phiên một lần, khi khách chưa từng chat
    let t: ReturnType<typeof setTimeout> | undefined, h: ReturnType<typeof setTimeout> | undefined
    try {
      if (teaser && !hasMsgs && !sessionStorage.getItem(TEASED)) {
        t = setTimeout(() => {
          setTease(true)
          try { sessionStorage.setItem(TEASED, '1') } catch { /* chế độ riêng tư */ }
          h = setTimeout(() => setTease(false), 25000)
        }, 5000)
      }
    } catch { /* không có sessionStorage */ }
    return () => { clearTimeout(t); clearTimeout(h) }
  }, [teaser])
  useEffect(() => {
    if (!ready || busy) return
    // chỉ lưu tới câu trả lời thành công cuối cùng (câu hỏi bị lỗi không treo lại sau khi tải trang)
    const ok = msgs.filter((m) => !m.error)
    while (ok.length && ok[ok.length - 1].role === 'user') ok.pop()
    try { localStorage.setItem(KEY, JSON.stringify({ sid: sid.current, msgs: ok.slice(-MAX_KEEP) })) } catch { /* đầy bộ nhớ */ }
  }, [msgs, busy, ready])

  // cuộn xuống cuối khi có chữ mới
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [msgs, open])

  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => taRef.current?.focus(), 60)
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('keydown', onKey)
    document.documentElement.classList.add('cb-open')
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey); document.documentElement.classList.remove('cb-open') }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const close = useCallback(() => { setOpen(false); setTimeout(() => btnRef.current?.focus(), 0) }, [])
  const openChat = useCallback((from: string) => {
    setOpen(true); setTease(false)
    if (!seen) { setSeen(true); try { localStorage.setItem(SEEN, '1') } catch { /* */ } }
    track('ai_chat_open', { page_path: pathname, from })
  }, [seen, pathname])
  // nút "Hỏi trợ lý AI" ở các trang khác: window.dispatchEvent(new CustomEvent('aihd-chat', { detail: { q } }))
  useEffect(() => {
    const on = (e: Event) => {
      const q = String((e as CustomEvent<{ q?: string }>).detail?.q ?? '').slice(0, 1000)
      openChat('page')
      if (q) setInput(q)
    }
    window.addEventListener('aihd-chat', on)
    return () => window.removeEventListener('aihd-chat', on)
  }, [openChat])
  // bấm link trong câu trả lời: trên điện thoại (khung chat phủ kín màn hình) thì đóng lại để xem trang
  const onNav = useCallback(() => { if (window.matchMedia('(max-width: 560px)').matches) setOpen(false) }, [])
  const onHuman = (where: string) => () => track('ai_chat_handoff', { page_path: pathname, where })

  async function send(text: string, base: Msg[] = msgs) {
    const q = text.trim()
    if (!q || busy) return
    const history = [...base.filter((m) => !m.error), { role: 'user' as const, content: q }]
    setMsgs([...history, { role: 'assistant', content: '' }])
    setInput('')
    if (taRef.current) taRef.current.style.height = 'auto'
    setBusy(true)
    track('ai_chat_question', { page_path: pathname, turn: history.filter((m) => m.role === 'user').length })
    const ac = new AbortController()
    abort.current = ac
    const fail = (t: string) => setMsgs((p) => {
      const n = [...p]
      const last = n[n.length - 1]
      if (last?.role === 'assistant' && !last.content) n.pop()
      return [...n, { role: 'assistant', content: t, error: true, handoff: !!humanUrl }]
    })
    try {
      const res = await fetch('/api/chat', {
        method: 'POST', signal: ac.signal, credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'aihd' },
        body: JSON.stringify({ messages: history.slice(-12).map(({ role, content }) => ({ role, content: clean(content) })), path: pathname, title: document.title, sid: sid.current }),
      })
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null)
        fail(j?.error ?? 'Trợ lý đang bận, bạn thử lại sau nhé.')
        return
      }
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = '', got = false
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        let i: number
        while ((i = buf.indexOf('\n')) >= 0) {
          const ln = buf.slice(0, i).trim()
          buf = buf.slice(i + 1)
          if (!ln) continue
          let ev: { d?: string; error?: string; done?: boolean }
          try { ev = JSON.parse(ln) } catch { continue }
          if (ev.d) {
            got = true
            const d = ev.d
            setMsgs((p) => { const n = [...p]; const l = n[n.length - 1]; n[n.length - 1] = { ...l, content: l.content + d }; return n })
          } else if (ev.error) fail(ev.error)
        }
      }
      if (!got) setMsgs((p) => { const l = p[p.length - 1]; return l?.role === 'assistant' && !l.content ? [...p.slice(0, -1), { role: 'assistant', content: 'Xin lỗi, mình chưa trả lời được câu này. Bạn hỏi lại theo cách khác nhé.', error: true, handoff: !!humanUrl }] : p })
      else if (humanUrl) {
        // nút Messenger: AI đánh dấu, hoặc khách tự đòi gặp người thật
        setMsgs((p) => {
          const n = [...p], l = n[n.length - 1]
          if (l?.role === 'assistant' && !l.error && (l.content.includes(MARK) || WANTS_HUMAN.test(q))) {
            n[n.length - 1] = { ...l, handoff: true }
            track('ai_chat_handoff_offer', { page_path: pathname })
          }
          return n
        })
      }
    } catch (e) {
      if ((e as Error).name === 'AbortError') {
        setMsgs((p) => { const l = p[p.length - 1]; return l?.role === 'assistant' && !l.content ? p.slice(0, -1) : p })
      } else fail('Mất kết nối, bạn kiểm tra mạng rồi thử lại nhé.')
    } finally {
      setBusy(false)
      abort.current = null
    }
  }

  function reset() {
    abort.current?.abort()
    setMsgs([])
    sid.current = newSid()
    taRef.current?.focus()
  }

  const lastIsError = msgs[msgs.length - 1]?.error
  const lastUserIdx = msgs.map((m) => m.role).lastIndexOf('user')

  return (
    <>
      {tease && !open && (
        <div className="cb-tease" role="dialog" aria-label={`Lời chào từ ${name}`}>
          <button type="button" className="cb-tease-x" onClick={() => setTease(false)} aria-label="Ẩn lời chào"><Icon name="close" size={14} /></button>
          <button type="button" className="cb-tease-body" onClick={() => openChat('teaser')}>
            <span className="cb-ava sm" aria-hidden="true"><Icon name="robot" size={18} /></span>
            <span><b>{name}</b><span>{teaser}</span><em>Bấm để hỏi ngay →</em></span>
          </button>
        </div>
      )}
      <button ref={btnRef} type="button" className={`cb-fab${open ? ' on' : ''}${!seen && !open ? ' pulse' : ''}${tease && !open ? ' wiggle' : ''}`}
        aria-expanded={open} aria-controls="cb-panel" aria-label={open ? 'Đóng trợ lý AI' : `Mở ${name} — hỗ trợ trực tuyến`}
        onClick={() => (open ? close() : openChat('fab'))}>
        <Icon name={open ? 'close' : 'chat'} size={26} />
        {!open && <span className="cb-online" aria-hidden="true" />}
        {!open && !tease && <span className="cb-fab-tip" aria-hidden="true">Cần hỗ trợ? Hỏi trợ lý AI</span>}
      </button>
      {open && (
        <div id="cb-panel" className="cb-panel" role="dialog" aria-label={name}>
          <header className="cb-head">
            <span className="cb-ava" aria-hidden="true"><Icon name="robot" size={22} />{busy && <i className="cb-ava-ring" />}</span>
            <span className="cb-title"><b>{name}</b><small>{busy ? 'Đang suy nghĩ…' : <><i className="cb-dot-on" aria-hidden="true" />Trực tuyến · trả lời tự động bằng AI</>}</small></span>
            {humanUrl && <a className="cb-ico" href={humanUrl} target="_blank" rel="noopener noreferrer" title={humanLabel} aria-label={`${humanLabel} (Messenger)`} onClick={onHuman('header')}><Icon name="messenger" size={19} /></a>}
            {msgs.length > 0 && <button type="button" className="cb-ico" onClick={reset} title="Cuộc trò chuyện mới" aria-label="Cuộc trò chuyện mới"><Icon name="refresh" size={18} /></button>}
            <button type="button" className="cb-ico" onClick={close} title="Đóng" aria-label="Đóng"><Icon name="close" size={18} /></button>
          </header>
          <div className="cb-log" ref={logRef} aria-live="polite" aria-busy={busy}>
            <div className="cb-msg bot"><Rich text={greeting} onNav={onNav} /></div>
            {msgs.length === 0 && (suggest.length > 0 || humanUrl) && (
              <div className="cb-sugg">
                {suggest.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}
                {humanUrl && <a className="human" href={humanUrl} target="_blank" rel="noopener noreferrer" onClick={onHuman('suggest')}><Icon name="messenger" size={15} />{humanLabel}</a>}
              </div>
            )}
            {msgs.map((m, i) => {
              const last = i === msgs.length - 1
              const text = m.role === 'assistant' ? clean(m.content) : m.content
              return (
                <Fragment key={i}>
                  <div className={`cb-msg ${m.role === 'user' ? 'me' : 'bot'}${m.error ? ' err' : ''}${last && busy && text ? ' typing' : ''}${m.role === 'assistant' && !text ? ' thinking' : ''}`}>
                    {m.role === 'user' ? m.content : text ? <Rich text={text} onNav={onNav} /> : <Thinking />}
                  </div>
                  {m.handoff && humanUrl && !(last && busy) && <Handoff url={humanUrl} label={humanLabel} onClick={onHuman('answer')} />}
                </Fragment>
              )
            })}
            {lastIsError && lastUserIdx >= 0 && !busy && (
              <button type="button" className="cb-retry" onClick={() => send(msgs[lastUserIdx].content, msgs.slice(0, lastUserIdx))}>
                <Icon name="refresh" size={15} />Thử lại
              </button>
            )}
          </div>
          <form className="cb-form" onSubmit={(e) => { e.preventDefault(); send(input) }}>
            <textarea ref={taRef} rows={1} value={input} maxLength={1500} placeholder="Nhập câu hỏi…" aria-label="Câu hỏi cho trợ lý AI"
              onChange={(e) => { setInput(e.target.value); const t = e.target; t.style.height = 'auto'; t.style.height = `${Math.min(t.scrollHeight, 120)}px` }}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(input) } }} />
            {busy
              ? <button type="button" className="cb-send stop" onClick={() => abort.current?.abort()} aria-label="Dừng trả lời"><Icon name="stop" size={18} /></button>
              : <button type="submit" className="cb-send" disabled={!input.trim()} aria-label="Gửi"><Icon name="send" size={18} /></button>}
          </form>
          <p className="cb-note">
            <span>Hội thoại được lưu để hỗ trợ bạn tốt hơn.</span>
            {humanUrl && <a href={humanUrl} target="_blank" rel="noopener noreferrer" onClick={onHuman('footer')}>{humanLabel} →</a>}
          </p>
        </div>
      )}
    </>
  )
}
