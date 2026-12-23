'use client'

import { createContext, useCallback, useContext, useRef, useState } from 'react'

const P: Record<string, string> = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  cart: 'M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.7a1 1 0 0 0 1-.8L20 8H6M9 20a1 1 0 1 0 0 .01M17 20a1 1 0 1 0 0 .01',
  box: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  tag: 'M3 12V4h8l10 10-8 8zM7.5 8.5h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
  chip: 'M7 7h10v10H7zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4',
  fw: 'M12 3v12m0 0-4-4m4 4 4-4M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2',
  page: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  key: 'M15 7a4 4 0 1 1-3.5 5.9L4 20.4V17h3v-2h2l2.4-2.4A4 4 0 0 1 15 7zM17 8h.01',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
  ext: 'M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5',
  plus: 'M12 5v14M5 12h14',
  save: 'M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 3v5h7V3M8 21v-7h8v7',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  chat: 'M4 5h16v11H9l-5 4zM8 9h8M8 12h5',
  star: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  back: 'M15 6l-6 6 6 6',
  money: 'M3 7h18v10H3zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7 10v.01M17 14v.01',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 17.5A2 2 0 0 0 4.1 20.5h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.3-4.3',
  burger: 'M4 6h16M4 12h16M4 18h16',
  x: 'M6 6l12 12M18 6 6 18',
  chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  bot: 'M12 3v3M7 7h10a3 3 0 0 1 3 3v6a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6a3 3 0 0 1 3-3zM9.5 12.5h.01M14.5 12.5h.01M9.5 16h5M2 12v2M22 12v2',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7H8.5a2.5 2.5 0 1 1 0-5C11 2 12 7 12 7zM12 7h3.5a2.5 2.5 0 1 0 0-5C13 2 12 7 12 7z',
  popup: 'M3 5h18v14H3zM7 9h10M7 13h6',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  truck: 'M3 6h11v10H3zM14 9h4l3 3v4h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01',
  undo: 'M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
  refresh: 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4',
}

export function Icon({ n }: { n: keyof typeof P | string }) {
  return (
    <svg width="1em" height="1em" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[n] ?? ''} />
    </svg>
  )
}

/* ── thông báo nổi ── */
interface T { id: number; kind: 'ok' | 'warn'; text: string }
interface Ctx {
  toast: (kind: 'ok' | 'warn', text: string) => void
  confirm: (o: { title: string; text?: string; ok?: string; danger?: boolean }) => Promise<boolean>
}
const UiCtx = createContext<Ctx>({ toast: () => {}, confirm: async () => false })
export const useUi = () => useContext(UiCtx)

export function UiProvider({ children }: { children: React.ReactNode }) {
  const [ts, setTs] = useState<T[]>([])
  const [dlg, setDlg] = useState<{ title: string; text?: string; ok?: string; danger?: boolean } | null>(null)
  const resolver = useRef<((v: boolean) => void) | null>(null)
  const seq = useRef(0)

  const toast = useCallback((kind: 'ok' | 'warn', text: string) => {
    const id = ++seq.current
    setTs((p) => [...p, { id, kind, text }])
    setTimeout(() => setTs((p) => p.filter((x) => x.id !== id)), kind === 'warn' ? 6000 : 3000)
  }, [])
  const confirm = useCallback((o: { title: string; text?: string; ok?: string; danger?: boolean }) => {
    setDlg(o)
    return new Promise<boolean>((r) => { resolver.current = r })
  }, [])
  const close = (v: boolean) => { setDlg(null); resolver.current?.(v); resolver.current = null }

  return (
    <UiCtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="adm-toasts" aria-live="polite">
        {ts.map((t) => (
          <div key={t.id} className={`adm-toast ${t.kind}`} role={t.kind === 'warn' ? 'alert' : 'status'}>
            <span className="t-ic">{t.kind === 'ok' ? '✓' : '!'}</span><span>{t.text}</span>
          </div>
        ))}
      </div>
      {dlg && (
        <div className="adm-modal" onClick={() => close(false)} onKeyDown={(e) => e.key === 'Escape' && close(false)}>
          <div className="adm-dialog" role="dialog" aria-modal="true" aria-label={dlg.title} onClick={(e) => e.stopPropagation()}>
            <h3>{dlg.title}</h3>
            {dlg.text && <p>{dlg.text}</p>}
            <div className="acts">
              <button className="btn btn-ghost" onClick={() => close(false)} autoFocus>Huỷ</button>
              <button className={`btn ${dlg.danger ? 'btn-danger' : 'btn-primary'}`} onClick={() => close(true)}>{dlg.ok ?? 'Đồng ý'}</button>
            </div>
          </div>
        </div>
      )}
    </UiCtx.Provider>
  )
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card" aria-busy="true" aria-label="Đang tải">
      <div style={{ display: 'grid', gap: 14 }}>
        {Array.from({ length: rows }, (_, i) => <div key={i} className="adm-skel" style={{ width: `${95 - (i % 3) * 18}%` }} />)}
      </div>
    </div>
  )
}

export function Empty({ icon = '📭', title, children }: { icon?: string; title: string; children?: React.ReactNode }) {
  return <div className="adm-empty"><div className="big">{icon}</div><b>{title}</b>{children && <div style={{ marginTop: 6 }}>{children}</div>}</div>
}
