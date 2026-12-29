'use client'

import Link from 'next/link'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Icon } from './Icon'

// Phần tương tác của chuyên mục Học lập trình. Tiến độ lưu trong trình duyệt nên học sinh không cần tài khoản.

const KEY = 'aihd-learn'
const EVT = 'aihd-learn'

let memory = '[]' // dùng khi trình duyệt chặn localStorage: tiến độ chỉ giữ trong lần mở trang này
const read = () => { try { return localStorage.getItem(KEY) ?? memory } catch { return memory } }
const parse = (s: string): string[] => { try { const v = JSON.parse(s); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : [] } catch { return [] } }

function subscribe(f: () => void) {
  window.addEventListener(EVT, f)
  window.addEventListener('storage', f) // mở nhiều tab
  return () => { window.removeEventListener(EVT, f); window.removeEventListener('storage', f) }
}

function useDone(): Set<string> {
  const raw = useSyncExternalStore(subscribe, read, () => '[]')
  return useMemo(() => new Set(parse(raw)), [raw])
}

function setDone(slug: string, on: boolean) {
  const s = new Set(parse(read()))
  if (on) s.add(slug); else s.delete(slug)
  memory = JSON.stringify([...s])
  try { localStorage.setItem(KEY, memory) } catch { /* bị chặn: vẫn giữ trong bộ nhớ */ }
  window.dispatchEvent(new Event(EVT))
}

type Item = { slug: string; title: string }

/** Thanh tiến độ + nút học tiếp ở trang lộ trình. */
export function CourseProgress({ lessons, qs = '' }: { lessons: Item[]; qs?: string }) {
  const done = useDone()
  const n = lessons.filter((l) => done.has(l.slug)).length
  const next = lessons.find((l) => !done.has(l.slug))
  if (!lessons.length) return null
  return (
    <div className="ls-progress">
      <Link href={`/hoc-lap-trinh/${(next ?? lessons[0]).slug}${qs}`} className="btn btn-primary btn-lg">
        <Icon name="play" /> {n === 0 ? 'Bắt đầu bài 1' : next ? 'Học tiếp' : 'Học lại từ đầu'}
      </Link>
      <div className="ls-bar-box">
        <span>{n === lessons.length ? 'Bạn đã học xong cả khoá!' : <>Đã học <b>{n}</b>/{lessons.length} bài{n > 0 && next ? <> · Tiếp theo: {next.title}</> : null}</>}</span>
        <div className="ls-bar" role="progressbar" aria-label="Tiến độ khoá học" aria-valuemin={0} aria-valuemax={lessons.length} aria-valuenow={n}>
          <i style={{ width: `${(n / lessons.length) * 100}%` }} />
        </div>
      </div>
    </div>
  )
}

/** Số thứ tự bài; học xong thì thành dấu tích. */
export function LessonNo({ slug, n }: { slug: string; n: number }) {
  const ok = useDone().has(slug)
  return <span className={`ls-no${ok ? ' ok' : ''}`}>{ok ? <><Icon name="check" /><span className="ls-sr">Bài {n}, đã học</span></> : n}</span>
}

export function DoneButton({ slug, next, qs = '' }: { slug: string; next?: Item | null; qs?: string }) {
  const ok = useDone().has(slug)
  return (
    <div className="card ls-done">
      <div><b>{ok ? 'Đã học xong bài này' : 'Làm xong bài này chưa?'}</b><small>Tiến độ lưu trên trình duyệt này, không cần tài khoản.</small></div>
      <button type="button" className={`btn ${ok ? 'btn-ghost' : 'btn-primary'}`} aria-pressed={ok} onClick={() => setDone(slug, !ok)}>
        <Icon name={ok ? 'refresh' : 'check'} /> {ok ? 'Bỏ đánh dấu' : 'Đánh dấu đã học'}
      </button>
      {ok && next && <Link href={`/hoc-lap-trinh/${next.slug}${qs}`} className="btn btn-primary">Bài tiếp theo <Icon name="arrow-right" /></Link>}
    </div>
  )
}

/** Khung mã nguồn: html đã tô màu sẵn ở server, code là bản gốc để sao chép và tải về. */
export function CodeBlock({ code, html, name }: { code: string; html: string; name: string }) {
  const [state, setState] = useState<'' | 'ok' | 'err'>('')
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setState('ok') } catch { setState('err') }
    setTimeout(() => setState(''), 2500)
  }
  const download = () => {
    const url = URL.createObjectURL(new Blob([code + '\n'], { type: 'text/plain;charset=utf-8' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `${name}.ino`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <div className="ls-code">
      <div className="ls-code-h">
        <span><Icon name="terminal" /> {name}.ino</span>
        <button type="button" onClick={copy} aria-live="polite"><Icon name={state === 'ok' ? 'check' : 'copy'} /> {state === 'ok' ? 'Đã chép' : state === 'err' ? 'Hãy bôi đen để chép' : 'Sao chép'}</button>
        <button type="button" onClick={download}><Icon name="download" /> Tải .ino</button>
      </div>
      <pre tabIndex={0} aria-label="Mã nguồn"><code dangerouslySetInnerHTML={{ __html: html }} /></pre>
    </div>
  )
}

type Q = { q: string; options: string[]; answer: number; explain: string }

export function Quiz({ items }: { items: Q[] }) {
  const [pick, setPick] = useState<Record<number, number>>({})
  const answered = Object.keys(pick).length
  const right = items.filter((q, i) => pick[i] === q.answer).length
  return (
    <div className="ls-quiz">
      {items.map((q, i) => {
        const p = pick[i]
        const has = p !== undefined
        return (
          <fieldset key={i} className="card">
            <legend>{i + 1}. {q.q}</legend>
            {q.options.map((o, k) => {
              const cls = !has ? '' : k === q.answer ? ' right' : k === p ? ' wrong' : ' dim'
              return (
                <button key={k} type="button" className={`ls-opt${cls}`} disabled={has} aria-pressed={p === k} onClick={() => setPick((s) => ({ ...s, [i]: k }))}>
                  <span>{o}</span>{has && k === q.answer && <Icon name="check-circle" />}{has && k === p && k !== q.answer && <Icon name="close" />}
                </button>
              )
            })}
            <div role="status">{has && <p className="ls-why"><b>{p === q.answer ? 'Đúng rồi!' : 'Chưa đúng.'}</b> {q.explain}</p>}</div>
          </fieldset>
        )
      })}
      {answered === items.length && (
        <p className="ls-score">Bạn trả lời đúng <b>{right}/{items.length}</b> câu. <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPick({})}><Icon name="refresh" /> Làm lại</button></p>
      )}
    </div>
  )
}
