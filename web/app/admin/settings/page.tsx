'use client'

import { useEffect, useState } from 'react'
import { call } from '@/lib/client-api'
import { Flash } from '@/components/admin/Shell'
import { Icon, Skeleton, useUi } from '@/components/admin/ui'

interface Group { title: string; fields: { name: string; label: string; type: string; rows?: number }[] }

export default function Settings() {
  const [groups, setGroups] = useState<Group[]>([])
  const [v, setV] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null)
  const { toast } = useUi()
  useEffect(() => {
    Promise.all([
      call<{ groups: Group[] }>('/api/admin/settings/schema', { admin: true }),
      call<Record<string, string>>('/api/admin/settings', { admin: true }),
    ])
      .then(([g, s]) => { setGroups(g.groups); setV(s) })
      .catch((e) => setMsg({ kind: 'warn', text: e.message }))
  }, [])
  async function save(e: React.FormEvent) {
    e.preventDefault()
    try {
      await call('/api/admin/settings', { method: 'PUT', json: v, admin: true })
      toast('ok', 'Đã lưu cài đặt.')
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
  }
  return (
    <>
      <div className="adm-head"><h1>Cài đặt</h1><span className="sub">Thông tin website, cửa hàng và đăng nhập quản trị.</span></div>
      {msg && <Flash kind={msg.kind}>{msg.text}</Flash>}
      {groups.length === 0 && !msg && <Skeleton />}
      <form className="adm-form" onSubmit={save}>
        {groups.map((g) => (
          <div key={g.title} className="card adm-form">
            <h3>{g.title}</h3>
            {g.fields.map((f) =>
              f.type === 'textarea' ? (
                <label key={f.name}>{f.label}<textarea rows={f.rows} value={v[f.name] ?? ''} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} /></label>
              ) : (
                <label key={f.name}>{f.label}<input type="text" value={v[f.name] ?? ''} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} /></label>
              ),
            )}
          </div>
        ))}
        <div className="form-actions" style={{ margin: 0, padding: 0, background: 'none', position: 'static' }}><button className="btn btn-primary"><Icon n="save" />Lưu cài đặt</button></div>
      </form>
    </>
  )
}
