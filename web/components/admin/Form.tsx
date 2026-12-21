'use client'

export interface Field {
  name: string
  label: string
  type: 'text' | 'textarea' | 'html' | 'number' | 'date' | 'checkbox' | 'select' | 'products'
  help?: string
  required?: boolean
  pattern?: string
  rows?: number
  options?: { value: string; label: string }[]
  nullable?: boolean
  pick?: string // chữ trên ô chọn của kiểu 'products', vd "linh kiện"
}
export type Values = Record<string, unknown>

/** `form`: id của <form> mà ô này thuộc về khi nằm ngoài nó (cột “Tuỳ chọn nhanh”). */
export function FieldInput({ f, value, onChange, form }: { f: Field; value: unknown; onChange: (v: unknown) => void; form?: string }) {
  const help = f.help ? <small className="help">{f.help}</small> : null
  const v = value ?? ''
  if (f.type === 'checkbox')
    return (
      <label className="check">
        <input type="checkbox" form={form} checked={!!Number(value)} onChange={(e) => onChange(e.target.checked ? 1 : 0)} /> {f.label}
        {help && <> — {help}</>}
      </label>
    )
  if (f.type === 'products') return <ProductPicker f={f} value={String(v)} onChange={onChange} form={form} help={help} />
  if (f.type === 'select')
    return (
      <label>{f.label}
        <select form={form} value={String(v)} onChange={(e) => onChange(e.target.value)}>
          {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        {help}
      </label>
    )
  if (f.type === 'textarea' || f.type === 'html')
    return (
      <label>{f.label}
        <textarea form={form} className={f.type === 'html' ? 'code' : ''} rows={f.rows ?? (f.type === 'html' ? 6 : 3)} value={String(v)} onChange={(e) => onChange(e.target.value)} />
        {help}
      </label>
    )
  return (
    <label>{f.label}
      <input form={form} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} required={f.required} value={String(v)} onChange={(e) => onChange(e.target.value)} />
      {help}
    </label>
  )
}

/** Chọn nhiều sản phẩm (lưu dạng "slug-a,slug-b"), giữ thứ tự chọn; mũi tên để đổi thứ tự hiển thị. */
function ProductPicker({ f, value, onChange, form, help }: { f: Field; value: string; onChange: (v: unknown) => void; form?: string; help: React.ReactNode }) {
  const picked = value.split(',').map((x) => x.trim()).filter(Boolean)
  const name = (slug: string) => f.options?.find((o) => o.value === slug)?.label ?? `${slug} (không tìm thấy)`
  const set = (list: string[]) => onChange(list.join(','))
  const move = (i: number, d: number) => { const l = [...picked]; [l[i], l[i + d]] = [l[i + d], l[i]]; set(l) }
  const rest = (f.options ?? []).filter((o) => !picked.includes(o.value))
  return (
    <div className="pick-field">
      <span className="pick-label">{f.label}</span>
      {picked.length > 0 && (
        <ol className="pick-list">
          {picked.map((s, i) => (
            <li key={s}>
              <span>{name(s)} <small className="muted">{s}</small></span>
              <button type="button" className="linkbtn" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Lên">↑</button>
              <button type="button" className="linkbtn" disabled={i === picked.length - 1} onClick={() => move(i, 1)} aria-label="Xuống">↓</button>
              <button type="button" className="linkbtn danger" onClick={() => set(picked.filter((x) => x !== s))} aria-label={`Bỏ ${name(s)}`}>Bỏ</button>
            </li>
          ))}
        </ol>
      )}
      <select form={form} value="" aria-label={`Thêm vào “${f.label}”`} onChange={(e) => e.target.value && set([...picked, e.target.value])}>
        <option value="">+ Thêm {f.pick ?? 'sản phẩm'}…</option>
        {rest.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {help}
    </div>
  )
}
