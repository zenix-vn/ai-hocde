'use client'

export interface Field {
  name: string
  label: string
  type: 'text' | 'textarea' | 'html' | 'number' | 'date' | 'checkbox' | 'select'
  help?: string
  required?: boolean
  pattern?: string
  rows?: number
  options?: { value: string; label: string }[]
  nullable?: boolean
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
