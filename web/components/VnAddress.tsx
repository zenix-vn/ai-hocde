'use client'

// Chọn địa chỉ theo đơn vị hành chính 2 cấp (từ 01/07/2025): Tỉnh/thành phố → Phường/xã/đặc khu.
// Ô chọn có tìm kiếm không dấu ("ba dinh" → "Phường Ba Đình"), dùng được bằng bàn phím (combobox ARIA).

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Icon } from '@/components/Icon'

export interface Unit { code: number; name: string; type: string }

/** bỏ dấu tiếng Việt, chữ thường — để tìm kiếm */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().trim()
/** tên không kèm loại đơn vị: "Phường Ba Đình" → "Ba Đình" */
const short = (n: string) => n.replace(/^(Thành phố|Tỉnh|Phường|Xã|Đặc khu)\s+/i, '')

const cache: { provinces?: Promise<Unit[]>; wards: Record<number, Promise<Unit[]>> } = { wards: {} }
function getJSON<T>(url: string, key: string): Promise<T[]> {
  return fetch(url).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() }).then((j) => j[key] as T[])
}
const loadProvinces = () => (cache.provinces ??= getJSON<Unit>('/api/vn/provinces', 'provinces').catch((e) => { cache.provinces = undefined; throw e }))
const loadWards = (p: number) => (cache.wards[p] ??= getJSON<Unit>(`/api/vn/provinces/${p}/wards`, 'wards')
  .then((l) => [...l].sort((a, b) => short(a.name).localeCompare(short(b.name), 'vi')))
  .catch((e) => { delete cache.wards[p]; throw e }))

function Combo({ label, hint, options, value, onChange, placeholder, disabled, loading, autoComplete, invalid, inputRef }: {
  label: string; hint?: string; options: Unit[]; value: number; onChange: (u: Unit | null) => void
  placeholder: string; disabled?: boolean; loading?: boolean; autoComplete?: string; invalid?: boolean; inputRef?: React.Ref<HTMLInputElement>
}) {
  const id = useId()
  const sel = options.find((o) => o.code === value) ?? null
  const [text, setText] = useState(sel?.name ?? '')
  const [open, setOpen] = useState(false)
  const [act, setAct] = useState(0)
  const [typing, setTyping] = useState(false)
  const listRef = useRef<HTMLUListElement>(null)
  useEffect(() => { if (!typing) setText(sel?.name ?? '') }, [sel, typing])

  const list = useMemo(() => {
    const q = typing ? fold(text) : ''
    if (!q) return options
    const words = q.split(/\s+/)
    // mỗi từ gõ phải là đầu của một từ trong tên ("ha" khớp Hà Nội, không khớp "tHAnh phố"); hạng 0: tên bắt đầu bằng chuỗi gõ
    const rank = (o: Unit) => {
      const s = fold(short(o.name)), parts = fold(o.name).split(/\s+/)
      if (s.startsWith(q)) return 0
      if (words.every((w) => parts.some((p) => p.startsWith(w)))) return 1
      return q.length >= 3 && s.includes(q) ? 2 : -1
    }
    return options.map((o) => [o, rank(o)] as const).filter(([, r]) => r >= 0).sort((a, b) => a[1] - b[1]).map(([o]) => o)
  }, [options, text, typing])
  useEffect(() => { setAct(0) }, [text])
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector<HTMLElement>(`[data-i="${act}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [act, open])

  // danh sách mở xuống dưới: nếu ô nằm sát đáy màn hình (điện thoại) thì cuộn lên cho thấy đủ gợi ý
  function reveal(el: HTMLElement) {
    requestAnimationFrame(() => { if (el.getBoundingClientRect().bottom + 260 > window.innerHeight) el.closest('.combo')?.scrollIntoView({ block: 'start', behavior: 'smooth' }) })
  }
  function pick(o: Unit) { onChange(o); setText(o.name); setTyping(false); setOpen(false) }
  function onBlur() {
    setTimeout(() => {
      setOpen(false)
      if (typing) {
        // gõ đúng tên (không dấu cũng được) thì nhận luôn, không thì trả về lựa chọn cũ
        const exact = options.find((o) => fold(o.name) === fold(text) || fold(short(o.name)) === fold(text))
        if (exact) pick(exact); else { setTyping(false); setText(sel?.name ?? '') }
      }
    }, 120)
  }
  function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else setAct((a) => Math.min(a + 1, list.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAct((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter') { if (open && list[act]) { e.preventDefault(); pick(list[act]) } }
    else if (e.key === 'Escape') { if (open) { e.preventDefault(); setOpen(false); setTyping(false); setText(sel?.name ?? '') } }
  }
  const lid = `${id}-list`
  return (
    <div className={`combo${open ? ' open' : ''}${invalid ? ' invalid' : ''}`}>
      <label htmlFor={`${id}-in`}>{label}{hint && <small className="help"> — {hint}</small>}</label>
      <div className="combo-box">
        <input ref={inputRef} id={`${id}-in`} type="text" role="combobox" aria-expanded={open} aria-controls={lid} aria-autocomplete="list"
          aria-activedescendant={open && list[act] ? `${id}-o${list[act].code}` : undefined} aria-invalid={invalid || undefined}
          autoComplete={autoComplete} disabled={disabled} placeholder={loading ? 'Đang tải…' : placeholder} value={text} spellCheck={false}
          onChange={(e) => { setText(e.target.value); setTyping(true); setOpen(true) }}
          onFocus={(e) => { e.target.select(); setOpen(true); reveal(e.target) }} onClick={() => setOpen(true)} onBlur={onBlur} onKeyDown={onKey} />
        <Icon name="chevron-down" className="combo-chev" />
      </div>
      {open && !disabled && (
        <ul ref={listRef} id={lid} role="listbox" className="combo-list" aria-label={label}>
          {list.length === 0 && <li className="combo-empty" role="presentation">{loading ? 'Đang tải…' : 'Không tìm thấy — thử gõ không dấu, VD “ba dinh”'}</li>}
          {list.map((o, i) => (
            <li key={o.code} id={`${id}-o${o.code}`} data-i={i} role="option" aria-selected={o.code === value}
              className={`${i === act ? 'act' : ''}${o.code === value ? ' sel' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(o) }} onMouseEnter={() => setAct(i)}>
              {o.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export interface VnAddr { province_code: number; ward_code: number; province: string; ward: string }

export default function VnAddress({ value, onChange, invalid }: { value: VnAddr; onChange: (v: VnAddr) => void; invalid?: 'province' | 'ward' | '' }) {
  const [provs, setProvs] = useState<Unit[]>([])
  const [wards, setWards] = useState<Unit[]>([])
  const [loadingW, setLoadingW] = useState(false)
  const [err, setErr] = useState('')
  const wardRef = useRef<HTMLInputElement>(null)
  useEffect(() => { loadProvinces().then(setProvs).catch(() => setErr('Không tải được danh sách tỉnh/thành, vui lòng tải lại trang.')) }, [])
  useEffect(() => {
    if (!value.province_code) { setWards([]); return }
    let live = true
    setLoadingW(true)
    loadWards(value.province_code).then((l) => { if (live) setWards(l) }).catch(() => live && setErr('Không tải được danh sách phường/xã.')).finally(() => live && setLoadingW(false))
    return () => { live = false }
  }, [value.province_code])
  return (
    <div className="vn-addr">
      {err && <p className="err small" role="alert">{err}</p>}
      <Combo label="Tỉnh / thành phố" options={provs} value={value.province_code} loading={!provs.length && !err} autoComplete="address-level1"
        placeholder="Chọn hoặc gõ tên, VD: Hà Nội" invalid={invalid === 'province'}
        onChange={(u) => {
          if ((u?.code ?? 0) === value.province_code) return
          onChange({ province_code: u?.code ?? 0, province: u?.name ?? '', ward_code: 0, ward: '' })
          if (u) setTimeout(() => wardRef.current?.focus(), 50)
        }} />
      <Combo label="Phường / xã" options={wards} value={value.ward_code} inputRef={wardRef}
        disabled={!value.province_code} loading={loadingW} autoComplete="address-level2" invalid={invalid === 'ward'}
        placeholder={value.province_code ? 'Chọn hoặc gõ tên phường/xã' : 'Chọn tỉnh / thành phố trước'}
        onChange={(u) => onChange({ ...value, ward_code: u?.code ?? 0, ward: u?.name ?? '' })} />
    </div>
  )
}
