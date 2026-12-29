'use client'

import { useEffect, useRef, useState } from 'react'
import { call } from '@/lib/client-api'
import { toHtml } from '@/lib/rte'

// Trình soạn thảo trực quan (contentEditable), không dùng thư viện: giữ nguyên class / thuộc tính HTML sẵn có
// (callout, page-head, nút nạp firmware…). Chỉ ghi lại giá trị khi admin thực sự sửa.

/** Bỏ mã chạy được trước khi đưa HTML vào trang quản trị. */
function safe(html: string): string {
  const doc = new DOMParser().parseFromString(`<body>${html}`, 'text/html')
  doc.body.querySelectorAll('script').forEach((e) => e.remove())
  doc.body.querySelectorAll('*').forEach((e) => {
    for (const a of [...e.attributes]) if (/^on/i.test(a.name) || /^\s*javascript:/i.test(a.value)) e.removeAttribute(a.name)
  })
  return doc.body.innerHTML
}

/** HTML dán từ nơi khác (Word, web…): chỉ giữ cấu trúc, bỏ màu / cỡ chữ / class lạ. */
function cleanPaste(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.body.querySelectorAll('script,style,meta,link,title,noscript,iframe,object,svg,button,input,select,textarea').forEach((e) => e.remove())
  const keep = new Set(['P', 'BR', 'B', 'STRONG', 'I', 'EM', 'U', 'S', 'A', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TD', 'TH', 'IMG'])
  const walk = (el: Element) => {
    for (const c of [...el.children]) walk(c)
    if (el === doc.body) return
    for (const a of [...el.attributes]) {
      const ok = (['href', 'src', 'alt', 'colspan', 'rowspan'].includes(a.name)) && /^(https?:|\/|#|mailto:|tel:)/i.test(a.name === 'alt' || a.name.endsWith('span') ? '/' : a.value)
      if (!ok) el.removeAttribute(a.name)
    }
    if (el.tagName === 'H1') { const h = doc.createElement('h2'); h.append(...el.childNodes); el.replaceWith(h) }
    else if (el.tagName === 'DIV' && !el.querySelector('p,div,ul,ol,table,h2,h3')) { const p = doc.createElement('p'); p.append(...el.childNodes); el.replaceWith(p) }
    else if (!keep.has(el.tagName)) el.replaceWith(...el.childNodes)
  }
  walk(doc.body)
  return doc.body.innerHTML.replace(/<!--[\s\S]*?-->/g, '')
}

/** Giá trị lưu: ô trống → '' ; bỏ &nbsp; thừa do trình duyệt chèn. */
function output(el: HTMLElement): string {
  if (!el.textContent?.trim() && !el.querySelector('img,iframe,video,hr,table,esp-web-install-button')) return ''
  // Trình duyệt đặt danh sách / bảng / khung vào trong <p> (HTML không hợp lệ) → gỡ <p> bọc ngoài trên bản sao.
  const copy = el.cloneNode(true) as HTMLElement
  for (const p of copy.querySelectorAll('p')) if (p.querySelector(':scope > :is(ul,ol,table,div,h2,h3,blockquote,pre,p)')) p.replaceWith(...p.childNodes)
  return copy.innerHTML.replace(/(\S)&nbsp;(?=\S)/g, '$1 ').replace(/<p><br><\/p>$/, '').trim()
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

export function RichEditor({ value, onChange, rows = 6, label }: { value: string; onChange: (v: string) => void; rows?: number; label: string }) {
  const body = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const last = useRef<string | null>(null) // giá trị đang hiện trong khung, để không ghi đè khi đang gõ
  const range = useRef<Range | null>(null)
  const [source, setSource] = useState(false)
  const [err, setErr] = useState('')
  const big = rows > 4

  useEffect(() => {
    if (source || !body.current || value === last.current) return
    body.current.innerHTML = safe(toHtml(value))
    last.current = value
  }, [value, source])

  const emit = () => {
    if (!body.current) return
    const v = output(body.current)
    last.current = v
    onChange(v)
  }
  const cmd = (name: string, arg?: string) => {
    body.current?.focus()
    document.execCommand('defaultParagraphSeparator', false, 'p')
    document.execCommand(name, false, arg)
    emit()
  }
  const keepRange = () => {
    const s = window.getSelection()
    range.current = s && s.rangeCount && body.current?.contains(s.anchorNode) ? s.getRangeAt(0).cloneRange() : null
  }
  const restoreRange = () => {
    body.current?.focus()
    const s = window.getSelection()
    if (s && range.current) { s.removeAllRanges(); s.addRange(range.current) }
  }
  const link = () => {
    keepRange()
    const url = window.prompt('Dán đường dẫn (https://… hoặc /trang-trong-site):', 'https://')?.trim()
    if (!url || url === 'https://') return
    if (!/^(https?:\/\/|\/|#|mailto:|tel:)/i.test(url)) { setErr('Đường dẫn phải bắt đầu bằng https:// hoặc /'); return }
    setErr('')
    restoreRange()
    if (window.getSelection()?.isCollapsed) cmd('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`)
    else cmd('createLink', url)
  }
  async function upload(f: File | undefined) {
    if (!f) return
    const fd = new FormData()
    fd.set('file', f)
    setErr('')
    try {
      const { url } = await call<{ url: string }>('/api/admin/uploads', { method: 'POST', body: fd, admin: true })
      restoreRange()
      cmd('insertHTML', `<img src="${esc(url)}" alt="">`)
    } catch (e) { setErr((e as Error).message) }
    if (file.current) file.current.value = ''
  }
  const paste = (e: React.ClipboardEvent) => {
    const html = e.clipboardData.getData('text/html')
    if (!html) return // chữ thuần: để trình duyệt tự dán
    e.preventDefault()
    cmd('insertHTML', cleanPaste(html))
  }

  const B = (p: { t: string; on: () => void; children: React.ReactNode }) => (
    // giữ vùng đang bôi đen khi bấm nút
    <button type="button" title={p.t} aria-label={p.t} onMouseDown={(e) => e.preventDefault()} onClick={p.on}>{p.children}</button>
  )

  return (
    <div className="rte">
      <div className="rte-bar" role="toolbar" aria-label={`Định dạng: ${label}`}>
        {!source && <>
          {big && (
            <select aria-label="Kiểu đoạn" value="" onMouseDown={keepRange} onChange={(e) => { restoreRange(); if (e.target.value) cmd('formatBlock', e.target.value) }}>
              <option value="">Kiểu đoạn…</option>
              <option value="p">Đoạn văn</option>
              <option value="h2">Tiêu đề lớn</option>
              <option value="h3">Tiêu đề nhỏ</option>
              <option value="blockquote">Trích dẫn</option>
              <option value="pre">Khối mã</option>
            </select>
          )}
          <B t="Đậm (Ctrl+B)" on={() => cmd('bold')}><b>B</b></B>
          <B t="Nghiêng (Ctrl+I)" on={() => cmd('italic')}><i>I</i></B>
          <B t="Gạch chân (Ctrl+U)" on={() => cmd('underline')}><u>U</u></B>
          <span className="rte-sep" />
          <B t="Danh sách chấm" on={() => cmd('insertUnorderedList')}>• ≡</B>
          <B t="Danh sách số" on={() => cmd('insertOrderedList')}>1. ≡</B>
          <B t="Chèn link" on={link}>🔗</B>
          <B t="Bỏ link" on={() => cmd('unlink')}><s>🔗</s></B>
          {big && <>
            <B t="Chèn ảnh" on={() => { keepRange(); file.current?.click() }}>🖼</B>
            <B t="Hộp mẹo" on={() => cmd('insertHTML', '<div class="callout">Mẹo: </div><p><br></p>')}>💡</B>
            <B t="Hộp cảnh báo" on={() => cmd('insertHTML', '<div class="callout warn">Lưu ý: </div><p><br></p>')}>⚠</B>
            <B t="Chèn bảng 2 cột" on={() => cmd('insertHTML', `<table><tbody>${'<tr><td><br></td><td><br></td></tr>'.repeat(3)}</tbody></table><p><br></p>`)}>▦</B>
          </>}
          <span className="rte-sep" />
          <B t="Xoá định dạng" on={() => cmd('removeFormat')}>✕</B>
          <B t="Hoàn tác (Ctrl+Z)" on={() => cmd('undo')}>↶</B>
          <B t="Làm lại (Ctrl+Y)" on={() => cmd('redo')}>↷</B>
        </>}
        <button type="button" className={`rte-src${source ? ' on' : ''}`} aria-pressed={source} onClick={() => { last.current = null; setSource(!source) }}>&lt;/&gt; HTML</button>
      </div>
      {source && <textarea className="code" aria-label={`${label} (mã HTML)`} rows={Math.max(4, rows)} value={value} onChange={(e) => onChange(e.target.value)} />}
      <div ref={body} className="rte-body" hidden={source} contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={label}
        style={{ minHeight: `${Math.max(3, Math.min(rows, 14)) * 1.6}em` }} onInput={emit} onPaste={paste} onFocus={() => document.execCommand('defaultParagraphSeparator', false, 'p')} />
      <input ref={file} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => upload(e.target.files?.[0])} />
      {err && <small className="err">{err}</small>}
    </div>
  )
}

type Step = { title: string; body: string }

const parseSteps = (s: string): Step[] => s.replace(/\r/g, '').trim().split(/\n\s*\n/).filter((b) => b.trim()).map((b) => {
  const [title, ...rest] = b.trim().split('\n')
  return { title, body: rest.join('\n').trim() }
})
// Định dạng lưu: mỗi bước một khối, dòng đầu là tên, các khối cách nhau 1 dòng trống → nội dung không được có xuống dòng thật.
const joinSteps = (l: Step[]) => l.filter((x) => x.title.trim() || x.body)
  .map((x, i) => `${x.title.trim() || `Bước ${i + 1}`}\n${x.body.replace(/\r?\n/g, '&#10;')}`.trim()).join('\n\n')

/** "Các bước" của công thức build: mỗi bước một ô tên + một khung soạn thảo. */
export function StepsEditor({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [steps, setSteps] = useState<(Step & { k: number })[]>([])
  const last = useRef<string | null>(null)
  const seq = useRef(0)
  useEffect(() => {
    if (value === last.current) return // chỉ dựng lại khi giá trị đổi từ bên ngoài (tải trang, AI soạn nháp)
    last.current = value
    setSteps(parseSteps(value).map((s) => ({ ...s, k: ++seq.current })))
  }, [value])
  const set = (l: (Step & { k: number })[]) => {
    setSteps(l)
    last.current = joinSteps(l)
    onChange(last.current)
  }
  const move = (i: number, d: number) => { const l = [...steps]; [l[i], l[i + d]] = [l[i + d], l[i]]; set(l) }
  return (
    <div className="rte-steps">
      {steps.map((s, i) => (
        <fieldset key={s.k}>
          <legend>Bước {i + 1}</legend>
          <div className="rte-step-head">
            <input type="text" aria-label={`Tên bước ${i + 1}`} placeholder="Tên bước" value={s.title} onChange={(e) => set(steps.map((x) => (x.k === s.k ? { ...x, title: e.target.value } : x)))} />
            <button type="button" className="linkbtn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên">↑</button>
            <button type="button" className="linkbtn" disabled={i === steps.length - 1} onClick={() => move(i, 1)} aria-label="Xuống">↓</button>
            <button type="button" className="linkbtn danger" onClick={() => set(steps.filter((x) => x.k !== s.k))}>Bỏ</button>
          </div>
          <RichEditor label={`Nội dung bước ${i + 1}`} rows={5} value={s.body} onChange={(body) => set(steps.map((x) => (x.k === s.k ? { ...x, body } : x)))} />
        </fieldset>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setSteps([...steps, { k: ++seq.current, title: '', body: '' }])}>+ Thêm bước</button>
    </div>
  )
}
