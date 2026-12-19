'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Icon } from '@/components/Icon'
import Crumb from '@/components/Crumb'

export default function Lookup() {
  const router = useRouter()
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  return (
    <main id="main">
      <div className="page-head"><div className="wrap"><Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Tra cứu đơn hàng' }]} /><h1>Tra cứu <span>đơn hàng</span></h1></div></div>
      <section className="tight"><div className="wrap">
        <form className="card form narrow-form" onSubmit={(e) => { e.preventDefault(); router.push(`/don-hang/${encodeURIComponent(code.trim().toUpperCase())}?phone=${encodeURIComponent(phone)}`) }}>
          <label>Mã đơn hàng<input type="text" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="AH261212ABCDE" /></label>
          <label>Số điện thoại đặt hàng<input type="text" required inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></label>
          <button className="btn btn-primary"><Icon name="search" /> Tra cứu</button>
        </form>
      </div></section>
    </main>
  )
}
