'use client'

/*
 * Nút và hộp thoại nạp firmware: cắm mạch → chọn mạch → Đồng ý → xoá, nạp → xong → nạp mạch tiếp theo.
 * Không hỏi "có xoá không": luôn xoá sạch, cảnh báo hiện ngay sau khi chọn mạch.
 *
 * <FlasherScript/> đặt ở trang có nút nạp. Nó định nghĩa thẻ <esp-web-install-button manifest="…"> (giữ tên và các
 * slot của ESP Web Tools vì bài viết trong CMS cũng dùng thẻ này) và gắn MỘT hộp thoại chung vào trang:
 *   slot="activate"     nút bấm (data-ev-id = id firmware, để thống kê)
 *   slot="unsupported"  hiện khi trình duyệt không nạp được
 *   slot="note"         cảnh báo riêng của firmware, chỉ hiện trong hộp thoại
 * Phần nói chuyện với chip: lib/flasher.ts.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ev } from '@/lib/ev'
import { canFlash, Flash, FlashError, openConsole, pickPort, warmUp, type Port, type Progress } from '@/lib/flasher'
import { inAppBrowser } from '@/lib/nudge'
import { Icon } from './Icon'
import { FW_EVENT, type FwEvent } from './Nudge'
import '@/app/flasher.css'

interface Job { manifest: string; note: string; t?: string; id?: number }
const OPEN = 'aihd-flash'

export const flashable = () => canFlash() && !inAppBrowser(navigator.userAgent)

/* ---------------- thẻ <esp-web-install-button> ---------------- */

function defineButton() {
  if (customElements.get('esp-web-install-button')) return
  customElements.define('esp-web-install-button', class extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return
      const ok = flashable()
      const slot = document.createElement('slot')
      slot.name = ok ? 'activate' : window.isSecureContext ? 'unsupported' : 'not-allowed'
      slot.textContent = ok ? '' : 'Trình duyệt này chưa nạp được. Hãy mở trang bằng Chrome trên máy tính hoặc điện thoại.'
      if (ok) {
        const b = document.createElement('button')
        b.textContent = 'Kết nối & nạp ngay'
        slot.append(b)
        slot.addEventListener('click', (e) => { e.preventDefault(); this.flash() })
        warmUp()
      }
      this.attachShadow({ mode: 'open' }).append(slot)
    }

    flash() {
      const btn = this.querySelector<HTMLElement>('[data-ev-id]')
      const detail: Job = {
        manifest: this.getAttribute('manifest') ?? '',
        note: this.querySelector('[slot=note]')?.innerHTML.replace(/<a /g, '<a target="_blank" ') ?? '',
        t: btn?.dataset.evT, id: Number(btn?.dataset.evId) || undefined,
      }
      window.dispatchEvent(new CustomEvent<Job>(OPEN, { detail }))
    }
  })
}

export function FlasherScript() {
  useEffect(() => {
    const id = 'fl-root'
    if (!document.getElementById(id)) {
      const el = document.createElement('div')
      el.id = id
      ;(document.querySelector('.site') ?? document.body).append(el)
      createRoot(el).render(<Flasher />)
    }
    defineButton()
  }, [])
  return null
}

/* ---------------- hộp thoại ---------------- */

type State =
  | { k: 'idle' }
  | { k: 'none' }
  | { k: 'warn'; chip?: string }
  | { k: 'run'; p: Progress }
  | { k: 'done'; secs: number }
  | { k: 'err'; title: string; msg: string; retry: boolean }

const TITLE: Record<FlashError['kind'], string> = {
  file: 'Chưa tải được firmware', busy: 'Mạch đang bận', connect: 'Chưa kết nối được với mạch',
  chip: 'Firmware không hợp với mạch này', lost: 'Mạch bị ngắt kết nối', write: 'Nạp chưa xong',
}
const STEP: Record<Progress['step'], string> = {
  connect: 'Đang kết nối với mạch…', file: 'Đang tải firmware…', erase: 'Đang xoá dữ liệu cũ…', write: 'Đang ghi firmware mới…',
}

function Flasher() {
  const dlg = useRef<HTMLDialogElement>(null)
  const job = useRef<Job | null>(null)
  const cur = useRef<Flash | null>(null)
  const port = useRef<Port>(null)
  const agreed = useRef(false)
  const last = useRef<'' | 'ok' | 'err'>('')
  const [s, setS] = useState<State>({ k: 'idle' })
  const [name, setName] = useState('')
  const [count, setCount] = useState(0)
  const busy = s.k === 'run'
  const open = s.k !== 'idle'

  const fail = useCallback((f: Flash, e: unknown) => {
    if (cur.current !== f) return
    cur.current = null
    f.cancel()
    const x = e instanceof FlashError ? e : new FlashError('write', String((e as Error)?.message ?? e))
    last.current = 'err'
    ev('flash_err', { t: job.current?.t, id: job.current?.id, l: x.message.slice(0, 100) })
    setS({ k: 'err', title: TITLE[x.kind], msg: x.message, retry: x.kind !== 'chip' })
  }, [])

  const agree = useCallback(async () => {
    const f = cur.current
    if (!f) return
    agreed.current = true
    const t0 = Date.now()
    setS({ k: 'run', p: { step: 'connect' } })
    try {
      await f.run((p) => { if (cur.current === f) setS({ k: 'run', p }) })
      if (cur.current !== f) return
      cur.current = null
      last.current = 'ok'
      ev('flash_ok', { t: job.current?.t, id: job.current?.id })
      setCount((n) => n + 1)
      setS({ k: 'done', secs: Math.round((Date.now() - t0) / 1000) })
    } catch (e) { fail(f, e) }
  }, [fail])

  /** Đã có cổng: nối và nhận diện ngay, cảnh báo hiện cùng lúc. Thử lại sau khi đã Đồng ý thì nạp luôn. */
  const begin = useCallback((p: Port) => {
    const j = job.current!
    const f = new Flash(p, j.manifest)
    port.current = p
    cur.current = f
    f.manifest.then((m) => { if (cur.current === f) setName([m.name, m.version && `v${m.version}`].filter(Boolean).join(' ')) }, () => {})
    if (agreed.current) { agree(); return }
    setS({ k: 'warn' })
    const early = (e: unknown) => { if (!agreed.current) fail(f, e) } // sau khi Đồng ý thì agree() tự báo lỗi
    f.ready.then((chip) => { if (cur.current === f && !agreed.current) setS({ k: 'warn', chip }) }, early)
    f.gone.catch(early)
  }, [agree, fail])

  const pick = useCallback(async () => {
    agreed.current = false
    try { begin(await pickPort()) } catch (e) {
      if ((e as Error).name === 'NotFoundError') setS({ k: 'none' })
      else setS({ k: 'err', title: TITLE.connect, msg: (e as Error).message, retry: false })
    }
  }, [begin])

  useEffect(() => {
    const on = (e: Event) => {
      job.current = (e as CustomEvent<Job>).detail
      last.current = ''
      setCount(0); setName('')
      pick()
    }
    window.addEventListener(OPEN, on)
    return () => window.removeEventListener(OPEN, on)
  }, [pick])

  useEffect(() => {
    const d = dlg.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
  }, [open])

  // Nút chính của mỗi bước nhận tiêu điểm: nạp cả loạt mạch chỉ cần Enter.
  useEffect(() => { dlg.current?.querySelector<HTMLElement>('[data-main]')?.focus() }, [s.k])

  useEffect(() => {
    if (!busy) return
    const stop = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', stop)
    return () => window.removeEventListener('beforeunload', stop)
  }, [busy])

  const close = () => {
    if (busy) return
    cur.current?.cancel()
    cur.current = null
    setS({ k: 'idle' })
    if (last.current) window.dispatchEvent(new CustomEvent<FwEvent>(FW_EVENT, { detail: { s: last.current, id: job.current?.id } }))
    last.current = ''
  }
  const consoleOf = () => {
    const p = port.current, m = job.current!.manifest
    close()
    openConsole(p, m).catch(() => alert('Không mở được cổng của mạch. Hãy rút cáp cắm lại rồi thử lại.'))
  }
  const again = { 'data-ev': 'flash', 'data-ev-t': job.current?.t, 'data-ev-id': job.current?.id }

  return (
    <dialog ref={dlg} className="fl" aria-labelledby="fl-h" onCancel={(e) => { e.preventDefault(); close() }}
      onClose={() => { if (busy) dlg.current?.showModal(); else if (open) close() }}>
      {!busy && <button type="button" className="fl-x" onClick={close} aria-label="Đóng"><Icon name="close" /></button>}

      {s.k === 'none' && <>
        <h2 id="fl-h">Chưa chọn mạch</h2>
        <p>Trong danh sách trình duyệt hiện ra, chọn dòng của mạch (<b>USB JTAG</b>, <b>USB Serial</b>, <b>CH340</b>, <b>CP210x</b>…). Không thấy dòng nào?</p>
        <ul>
          <li>Đổi cáp USB khác: nhiều cáp chỉ sạc, không truyền dữ liệu.</li>
          <li>Giữ nút <b>BOOT</b> trên mạch rồi cắm cáp.</li>
          <li>Máy tính: cài <a href="/huong-dan/nap-firmware#driver" target="_blank">driver CH340/CP210x</a>. Điện thoại: dùng cáp C–C hoặc đầu chuyển OTG.</li>
        </ul>
        <div className="fl-act"><button type="button" className="btn btn-primary" data-main onClick={pick}>Chọn lại mạch</button></div>
      </>}

      {s.k === 'warn' && <>
        <h2 id="fl-h">Nạp {name || 'firmware'}?</h2>
        <div className="fl-warn">
          <Icon name="alert" />
          <div><b>Mạch sẽ bị xoá sạch trước khi nạp.</b> Firmware cũ, Wi-Fi và cài đặt đã lưu sẽ mất.</div>
        </div>
        {job.current?.note && <div className="fl-note" dangerouslySetInnerHTML={{ __html: job.current.note }} />}
        <p className="fl-chip" role="status">{s.chip ? <><Icon name="check-circle" /> Đã nhận diện mạch: <b>{s.chip}</b></> : <><i className="fl-spin" /> Đang nhận diện mạch…</>}</p>
        <div className="fl-act">
          <button type="button" className="btn btn-primary" data-main onClick={agree}>Đồng ý</button>
          <button type="button" className="btn btn-ghost" onClick={close}>Huỷ</button>
        </div>
      </>}

      {s.k === 'run' && <>
        <h2 id="fl-h">Đang nạp {name || 'firmware'}</h2>
        <progress className="fl-bar" max={100} value={s.p.step === 'write' ? s.p.pct : undefined} aria-label="Tiến độ nạp" />
        <p className="fl-step"><span role="status">{STEP[s.p.step]}</span>{s.p.step === 'write' && <b>{s.p.pct}%</b>}</p>
        <p className="fl-keep">Không rút cáp, không đóng trang này.</p>
      </>}

      {s.k === 'done' && <>
        <span className="fl-ico"><Icon name="check-circle" /></span>
        <h2 id="fl-h">Đã nạp xong</h2>
        <p>{name} · {s.secs} giây{count > 1 && <> · <b>{count} mạch</b> trong lượt này</>}</p>
        <p className="fl-keep">Mạch tự khởi động lại. Màn hình chưa lên thì bấm RST hoặc rút cáp cắm lại.</p>
        <div className="fl-act">
          <button type="button" className="btn btn-primary" data-main {...again} onClick={pick}><Icon name="bolt" /> Nạp mạch tiếp theo</button>
          <button type="button" className="btn btn-ghost" onClick={close}>Đóng</button>
        </div>
        <button type="button" className="fl-link" onClick={consoleOf}>Cài Wi-Fi hoặc xem nhật ký của mạch</button>
      </>}

      {s.k === 'err' && <>
        <span className="fl-ico bad"><Icon name="alert" /></span>
        <h2 id="fl-h">{s.title}</h2>
        <p role="alert">{s.msg}</p>
        <div className="fl-act">
          {s.retry && <button type="button" className="btn btn-primary" data-main onClick={() => begin(port.current)}>Thử lại</button>}
          <button type="button" className={`btn ${s.retry ? 'btn-ghost' : 'btn-primary'}`} onClick={pick}>Chọn mạch khác</button>
        </div>
      </>}
    </dialog>
  )
}

/* ---------------- trình duyệt không nạp được ---------------- */

/** Cách mở trang này ở nơi nạp được, theo đúng máy khách đang dùng. */
export function OpenInChrome() {
  const [at, setAt] = useState<'' | 'app' | 'android' | 'ios' | 'crios' | 'pc'>('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    const ua = navigator.userAgent
    setAt(/Android/i.test(ua) ? (inAppBrowser(ua) ? 'app' : 'android')
      : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? (/CriOS/.test(ua) ? 'crios' : 'ios') : 'pc')
  }, [])
  const copy = () => navigator.clipboard?.writeText(location.href).then(() => setCopied(true)).catch(() => {})
  const chrome = () => {
    location.href = at === 'ios' ? location.href.replace(/^http/, 'googlechrome')
      : `intent://${location.host}${location.pathname}${location.search}#Intent;scheme=https;package=com.android.chrome;end`
  }
  return (
    <>
      {at === 'app' && <>Bạn đang xem trong ứng dụng khác (Facebook, Zalo…) nên chưa nạp được. Hãy mở trang này bằng <b>Chrome</b>.</>}
      {at === 'android' && <>Trình duyệt này chưa nạp được. Hãy mở trang này bằng <b>Chrome</b>.</>}
      {at === 'ios' && <>Hãy mở trang này bằng <b>Chrome</b> để nạp. Cần iPhone có cổng USB-C (iPhone 15 trở lên).</>}
      {at === 'crios' && <>Chrome trên máy này chưa cho trang web dùng cổng USB. Hãy cập nhật Chrome và iOS lên bản mới nhất rồi mở lại. Vẫn chưa được thì nạp bằng điện thoại Android hoặc máy tính.</>}
      {(at === 'pc' || at === '') && <>Trình duyệt này chưa nạp được. Hãy mở trang này bằng <b>Chrome, Edge hoặc Opera</b>.</>}
      {at && (
        <span className="fl-open">
          {(at === 'app' || at === 'android' || at === 'ios') && <button type="button" className="btn btn-primary" onClick={chrome}>Mở bằng Chrome</button>}
          <button type="button" className="btn btn-ghost" onClick={copy}><Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Đã sao chép' : 'Sao chép link'}</button>
        </span>
      )}
    </>
  )
}
