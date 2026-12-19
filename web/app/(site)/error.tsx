'use client'

import { Icon } from '@/components/Icon'

export default function Error({ reset }: { error: Error; reset: () => void }) {
  return (
    <main id="main"><div className="page-head"><div className="wrap">
      <h1>Có lỗi <span>xảy ra</span></h1>
      <p className="lead">Vui lòng thử lại sau ít phút.</p>
      <button className="btn btn-primary" onClick={reset}><Icon name="refresh" /> Thử lại</button>
    </div></div></main>
  )
}
