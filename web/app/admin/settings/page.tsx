'use client'

import { RichEditor } from '@/components/admin/RichEditor'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ApiError, call } from '@/lib/client-api'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'
import { MailPanel } from '@/components/admin/MailPanel'
import { suggestPrice } from '@/lib/taobao'

/* Schema do server gửi (server/admin.go → settingGroups). */
interface Opt { value: string; label: string }
interface Field {
  name: string; label: string; type: string; rows?: number; help?: string; suffix?: string; placeholder?: string
  options?: Opt[]; on?: string; off?: string; default?: string; half?: boolean; section?: string; max?: number; decimal?: boolean
}
interface Group { key: string; title: string; desc?: string; icon?: string; fields: Field[] }
type Vals = Record<string, string>

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase()
const vnd = (n: number) => n.toLocaleString('vi-VN')
// từ khoá đồng nghĩa cho ô tìm kiếm (đã bỏ dấu)
const SYN: Record<string, string[]> = {
  ship: ['ship', 'van chuyen', 'giao hang', 'spx'], phi: ['phi'], gia: ['gia', 'phi', 'ty gia'],
  bank: ['ngan hang', 'chuyen khoan', 'bank'], qr: ['qr', 'chuyen khoan'], sdt: ['hotline', 'dien thoai', 'zalo'],
  email: ['email', 'gmail'], seo: ['seo', 'mo ta'], lai: ['lai', 'markup'], tien: ['chuyen khoan', 'phi', 'gia'],
}

/* Kiểm tra nhanh ở trình duyệt, cùng luật với server (field.check). */
function check(f: Field, v: string): string {
  if (!v) return ''
  if (f.type === 'number' || f.type === 'money') {
    const ok = f.type === 'number' && f.decimal ? /^\d+(\.\d+)?$/.test(v) : /^\d+$/.test(v)
    if (!ok) return f.decimal ? 'Nhập số (dùng dấu chấm cho phần lẻ).' : 'Nhập số nguyên, không có chữ.'
    if (f.max && Number(v) > f.max) return `Tối đa ${vnd(f.max)}.`
  }
  if (f.type === 'email' && !/^[^\s@]+@[^\s@]+$/.test(v)) return 'Email không hợp lệ.'
  if (f.type === 'url' && !/^https?:\/\//.test(v)) return 'Link phải bắt đầu bằng https://'
  if (f.name === 'admin_google_emails' || f.name === 'mail_admin_to') {
    const bad = v.split('\n').map((l) => l.trim()).find((l) => l && !/^[^\s@]+@[^\s@]+$/.test(l))
    if (bad) return `Dòng “${bad}” không phải email.`
  }
  return ''
}

export default function Settings() {
  const [groups, setGroups] = useState<Group[]>([])
  const [saved, setSaved] = useState<Vals>({})
  const [v, setV] = useState<Vals>({})
  const [srvErr, setSrvErr] = useState<Vals>({})
  const [active, setActive] = useState('')
  const [q, setQ] = useState('')
  const [saving, setSaving] = useState(false)
  const [loadErr, setLoadErr] = useState('')
  const { toast, confirm } = useUi()
  const mainRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    Promise.all([
      call<{ groups: Group[] }>('/api/admin/settings/schema', { admin: true }),
      call<Vals>('/api/admin/settings', { admin: true }),
    ])
      .then(([g, s]) => {
        setGroups(g.groups); setSaved(s); setV(s)
        const h = decodeURIComponent(location.hash.slice(1))
        setActive(g.groups.some((x) => x.key === h) ? h : g.groups[0]?.key ?? '')
      })
      .catch((e) => setLoadErr((e as Error).message))
  }, [])

  const fields = useMemo(() => groups.flatMap((g) => g.fields.map((f) => ({ f, g }))), [groups])
  const dirty = useMemo(() => fields.filter(({ f }) => (v[f.name] ?? '') !== (saved[f.name] ?? '')).map(({ f }) => f.name), [fields, v, saved])
  const errs = useMemo(() => {
    const o: Vals = {}
    for (const { f } of fields) {
      const m = srvErr[f.name] || ((v[f.name] ?? '') !== (saved[f.name] ?? '') ? check(f, v[f.name] ?? '') : '')
      if (m) o[f.name] = m
    }
    return o
  }, [fields, v, saved, srvErr])
  const groupOf = useCallback((name: string) => fields.find((x) => x.f.name === name)?.g.key ?? '', [fields])

  const set = (name: string, val: string) => {
    setV((p) => ({ ...p, [name]: val }))
    if (srvErr[name]) setSrvErr((p) => { const n = { ...p }; delete n[name]; return n })
  }
  const go = (key: string) => {
    setActive(key); setQ('')
    history.replaceState(null, '', `#${key}`)
    mainRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }

  const save = useCallback(async () => {
    if (saving || dirty.length === 0) return
    const bad = Object.keys(errs)
    if (bad.length) {
      toast('warn', 'Có ô chưa hợp lệ, sửa các ô đánh dấu đỏ rồi lưu lại.')
      if (!q) setActive(groupOf(bad[0]))
      return
    }
    setSaving(true)
    const body: Vals = {}
    for (const n of dirty) body[n] = (v[n] ?? '').trim()
    try {
      await call('/api/admin/settings', { method: 'PUT', json: body, admin: true })
      // ô mật khẩu: server không trả lại, lưu xong thì xoá trên màn hình và ghi nhớ là đã có
      for (const { f } of fields) if (f.type === 'password' && f.name in body) { body[`${f.name}_set`] = '1'; body[f.name] = '' }
      setSaved((p) => ({ ...p, ...body })); setV((p) => ({ ...p, ...body })); setSrvErr({})
      toast('ok', `Đã lưu ${dirty.length} thay đổi.`)
    } catch (ex) {
      const f = ex instanceof ApiError ? (ex.data as { fields?: Vals } | undefined)?.fields : undefined
      if (f) { setSrvErr(f); if (!q) setActive(groupOf(Object.keys(f)[0])) }
      toast('warn', (ex as Error).message)
    } finally {
      setSaving(false)
    }
  }, [saving, dirty, errs, v, q, toast, groupOf, fields])

  const discard = async () => {
    if (await confirm({ title: 'Bỏ các thay đổi chưa lưu?', text: `${dirty.length} ô sẽ trở về giá trị đang dùng.`, ok: 'Bỏ thay đổi', danger: true })) {
      setV(saved); setSrvErr({})
    }
  }

  // Ctrl/⌘+S để lưu; cảnh báo khi rời trang còn thay đổi chưa lưu
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save() }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [save])
  useEffect(() => {
    if (!dirty.length) return
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty.length])

  const hits = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean)
    if (!words.length) return null
    // khớp đầu từ: “gia” không khớp “giao”
    const hit = (txt: string) => { const t = ' ' + txt.replace(/[^a-z0-9]+/g, ' '); return words.every((w) => (SYN[w] ?? [w]).some((x) => t.includes(' ' + x))) }
    return groups
      .map((g) => ({ g, fs: g.fields.filter((f) => hit(fold(`${f.label} ${f.help ?? ''} ${f.section ?? ''} ${f.suffix ?? ''} ${g.title} ${f.name}`))) }))
      .filter((x) => x.fs.length)
  }, [q, groups])

  const fieldProps = { v, saved, errs, set }
  const cur = groups.find((g) => g.key === active)

  return (
    <>
      <div className="adm-head"><h1>Cài đặt</h1><span className="sub">Thông tin website, cửa hàng, giao hàng và đăng nhập quản trị.</span></div>
      {loadErr && <Flash kind="warn">{loadErr}</Flash>}
      {!groups.length && !loadErr && <Skeleton rows={8} />}
      {groups.length > 0 && (
        <div className="st">
          <aside className="st-nav">
            <label className="st-search">
              <Icon n="search" />
              <input type="search" placeholder="Tìm cài đặt…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Tìm cài đặt" />
            </label>
            <nav aria-label="Nhóm cài đặt">
              {groups.map((g) => {
                const n = dirty.filter((d) => groupOf(d) === g.key).length
                const e = Object.keys(errs).some((d) => groupOf(d) === g.key)
                return (
                  <button key={g.key} type="button" className={`st-tab${!hits && g.key === active ? ' on' : ''}`} aria-current={!hits && g.key === active ? 'page' : undefined} onClick={() => go(g.key)}>
                    <Icon n={g.icon ?? 'gear'} /><span>{g.title}</span>
                    {e ? <i className="st-badge err" title="Có ô chưa hợp lệ">!</i> : n > 0 && <i className="st-badge" title={`${n} thay đổi chưa lưu`}>{n}</i>}
                  </button>
                )
              })}
            </nav>
          </aside>

          <div className="st-main" ref={mainRef}>
            {hits ? (
              hits.length === 0 ? (
                <div className="card st-none">Không có cài đặt nào khớp “{q}”.</div>
              ) : hits.map(({ g, fs }) => (
                <section key={g.key} className="card st-card">
                  <header className="st-head small">
                    <span className="st-ic"><Icon n={g.icon ?? 'gear'} /></span>
                    <div><h2>{g.title}</h2></div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(g.key)}>Mở nhóm</button>
                  </header>
                  <div className="st-grid">{fs.map((f) => <SettingField key={f.name} f={{ ...f, section: undefined }} {...fieldProps} />)}</div>
                </section>
              ))
            ) : cur && (
              <section className="card st-card" aria-labelledby={`st-h-${cur.key}`}>
                <header className="st-head">
                  <span className="st-ic"><Icon n={cur.icon ?? 'gear'} /></span>
                  <div><h2 id={`st-h-${cur.key}`}>{cur.title}</h2>{cur.desc && <p>{cur.desc}</p>}</div>
                </header>
                <div className="st-grid">
                  {cur.fields.map((f) => <SettingField key={f.name} f={f} {...fieldProps} />)}
                  <Extra g={cur.key} v={v} />
                </div>
              </section>
            )}
          </div>
        </div>
      )}

      {dirty.length > 0 && (
        <div className="st-bar" role="region" aria-label="Thay đổi chưa lưu">
          <span className="st-bar-t"><b>{dirty.length}</b> thay đổi chưa lưu</span>
          <span className="sp" />
          <button type="button" className="btn btn-ghost" onClick={discard} disabled={saving}><Icon n="undo" />Bỏ thay đổi</button>
          <button type="button" className="btn btn-primary" onClick={save} disabled={saving} title="Ctrl/⌘ + S">
            <Icon n="save" />{saving ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      )}
    </>
  )
}

/* ── một ô cài đặt ── */
function SettingField({ f, v, saved, errs, set }: { f: Field; v: Vals; saved: Vals; errs: Vals; set: (n: string, val: string) => void }) {
  const id = `st-${f.name}`
  const val = v[f.name] ?? ''
  const changed = val !== (saved[f.name] ?? '')
  const err = errs[f.name]
  const desc = [f.help && `${id}-h`, err && `${id}-e`].filter(Boolean).join(' ') || undefined
  const reset = changed && (
    <button type="button" className="st-reset" onClick={() => set(f.name, saved[f.name] ?? '')} title="Trả về giá trị đang dùng">
      <Icon n="undo" /><span className="t">Hoàn tác</span>
    </button>
  )
  const section = f.section && <h3 className="st-sec">{f.section}</h3>
  const foot = (
    <>
      {err && <p className="st-err" id={`${id}-e`} role="alert">{err}</p>}
      {f.help && <p className="help" id={`${id}-h`}>{f.help}</p>}
    </>
  )

  if (f.type === 'switch') {
    const on = (val || f.default || f.off) === f.on
    return (
      <>
        {section}
        <div className={`st-field st-sw${changed ? ' changed' : ''}`}>
          <div className="st-sw-t">
            <label htmlFor={id}>{f.label}</label>
            {foot}
          </div>
          {reset}
          <button id={id} type="button" role="switch" aria-checked={on} aria-describedby={desc} className="st-switch" onClick={() => set(f.name, on ? f.off! : f.on!)}>
            <span className="knob" /><span className="st-sw-l">{on ? 'Bật' : 'Tắt'}</span>
          </button>
        </div>
      </>
    )
  }

  const common = {
    id, 'aria-invalid': !!err || undefined, 'aria-describedby': desc,
    placeholder: f.placeholder ?? (f.default ? `Mặc định: ${f.type === 'money' ? vnd(Number(f.default)) : f.default}` : undefined),
  }
  let control: React.ReactNode
  if (f.type === 'rich') {
    control = <RichEditor label={f.label} rows={f.rows || 3} value={val} onChange={(x) => set(f.name, x)} />
  } else if (f.type === 'textarea' || f.type === 'code' || f.type === 'lines') {
    const lines = f.type === 'lines' ? val.split('\n').filter((l) => l.trim()).length : 0
    control = (
      <>
        <textarea {...common} rows={f.rows || 3} value={val} spellCheck={f.type === 'textarea'} className={f.type !== 'textarea' ? 'mono' : undefined} onChange={(e) => set(f.name, e.target.value)} />
        {f.type === 'lines' && <span className="st-count">{lines} dòng</span>}
      </>
    )
  } else if (f.type === 'select') {
    const opts = f.options ?? []
    const shown = val || f.default || ''
    const bin = (o: Opt) => (/^\d{6}$/.test(o.value) ? `${o.label} (${o.value})` : o.label)
    const extra = shown && !opts.some((o) => o.value === shown) ? [{ value: shown, label: `Mã BIN ${shown}` }] : []
    control = (
      <select {...common} value={shown} onChange={(e) => set(f.name, e.target.value)}>
        {opts.map((o) => <option key={o.value} value={o.value}>{bin(o)}</option>)}
        {extra.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    )
  } else if (f.type === 'money') {
    control = (
      <span className="st-affix">
        <input {...common} type="text" inputMode="numeric" value={val && /^\d+$/.test(val) ? vnd(Number(val)) : val}
          onChange={(e) => { const raw = e.target.value.replace(/[.\s,đ]/g, ''); set(f.name, raw) }} />
        <span className="suf">đ</span>
      </span>
    )
  } else if (f.type === 'number') {
    control = (
      <span className="st-affix">
        <input {...common} type="text" inputMode={f.decimal ? 'decimal' : 'numeric'} value={val}
          onChange={(e) => set(f.name, f.decimal ? e.target.value.replace(',', '.') : e.target.value.trim())} />
        {f.suffix && <span className="suf">{f.suffix}</span>}
      </span>
    )
  } else if (f.type === 'password') {
    control = <input {...common} type="password" autoComplete="new-password" value={val} onChange={(e) => set(f.name, e.target.value)}
      placeholder={saved[`${f.name}_set`] ? 'Đã lưu, nhập để đổi' : 'Chưa có'} />
  } else {
    const t = f.type === 'email' ? 'email' : f.type === 'url' ? 'url' : f.type === 'tel' ? 'tel' : 'text'
    control = <input {...common} type={t} value={val} onChange={(e) => set(f.name, e.target.value)} />
  }

  return (
    <>
      {section}
      <div className={`st-field${f.half ? ' half' : ''}${changed ? ' changed' : ''}${err ? ' bad' : ''}`}>
        <div className="st-lab"><label htmlFor={id}>{f.label}</label>{reset}</div>
        {control}
        {foot}
      </div>
    </>
  )
}

/* ── xem trước theo nhóm ── */
function Extra({ g, v }: { g: string; v: Vals }) {
  if (g === 'mail') return <MailPanel to={(v.mail_admin_to ?? '').split('\n')[0]?.trim() ?? ''} />
  if (g === 'taobao') {
    const rate = Number(v.tb_rate) || 3650, markup = Number(v.tb_markup) || 0, extra = Number(v.tb_extra_vnd) || 0
    return (
      <div className="st-preview">
        <b>Ví dụ</b>
        <span>Hàng giá <b>¥100</b> → giá bán gợi ý <b>{vnd(suggestPrice(100, rate, markup, extra))} đ</b></span>
        <small>= 100 × {vnd(rate)} × (1 + {markup}%) + {vnd(extra)} đ, làm tròn lên nghìn.</small>
      </div>
    )
  }
  if (g === 'shop') {
    const ship = Number(v.shop_ship_fee) || 0, free = Number(v.shop_free_ship_over) || 0
    const bank = v.shop_bank_bin && v.shop_bank_account
    return (
      <div className="st-preview">
        <b>Khách sẽ thấy</b>
        <span>Phí ship {ship ? `${vnd(ship)} đ` : 'miễn phí'}{ship && free ? `, miễn phí cho đơn từ ${vnd(free)} đ` : ''}.</span>
        <span>{bank ? `Chuyển khoản qua mã QR: ${v.shop_bank_account}${v.shop_bank_holder ? ` · ${v.shop_bank_holder}` : ''}.` : 'Chưa nhận chuyển khoản (thiếu ngân hàng hoặc số tài khoản).'}</span>
      </div>
    )
  }
  return null
}
