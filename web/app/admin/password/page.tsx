'use client'

import { useState } from 'react'
import { call } from '@/lib/client-api'
import { useUi } from '@/components/admin/ui'

export default function Password() {
  const [f, setF] = useState({ old: '', new: '', new2: '' })
  const { toast } = useUi()
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    try {
      await call('/api/admin/password', { method: 'POST', json: f, admin: true })
      toast('ok', 'Đã đổi mật khẩu.')
      setF({ old: '', new: '', new2: '' })
    } catch (ex) {
      toast('warn', (ex as Error).message)
    }
  }
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value })
  return (
    <>
      <div className="adm-head"><h1>Đổi mật khẩu</h1><span className="sub">Dùng khi đăng nhập bằng mật khẩu. Đăng nhập Google không bị ảnh hưởng.</span></div>
      <form className="card adm-form narrow-form" onSubmit={submit}>
        <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={f.old} onChange={set('old')} /></label>
        <label>Mật khẩu mới (≥ 10 ký tự)<input type="password" autoComplete="new-password" required value={f.new} onChange={set('new')} /></label>
        <label>Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" required value={f.new2} onChange={set('new2')} /></label>
        <div className="form-actions"><button className="btn btn-primary">Đổi mật khẩu</button></div>
      </form>
    </>
  )
}
