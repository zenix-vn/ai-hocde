'use client'

import { ytId } from '@/lib/video'
import { useEffect, useState } from 'react'
import { Icon } from './Icon'

/** Trạng thái Web Serial của trình duyệt (chỉ biết được ở client). */
export function SerialStatus() {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => setOk('serial' in navigator), [])
  const style = ok === null ? undefined : { color: ok ? 'var(--ok)' : 'var(--warn)' }
  return (
    <div id="serial-status" className="serial-status" style={style} role="status">
      {ok === null && <><Icon name="info" /> Đang kiểm tra trình duyệt…</>}
      {ok === true && <><Icon name="check-circle" /> Trình duyệt của bạn nạp firmware online được.</>}
      {ok === false && <><Icon name="alert" /> Trình duyệt này chưa hỗ trợ Web Serial — hãy mở bằng Chrome hoặc Edge trên máy tính, hoặc tải file để nạp bằng công cụ.</>}
    </div>
  )
}

/** Nạp ESP Web Tools (nút “Kết nối & Nạp”) — chỉ ở các trang có nút này. */
export function FlasherScript() {
  useEffect(() => {
    const src = '/esp-web-tools/install-button.js' // tự host (ESP Web Tools 10.5.2), không phụ thuộc CDN
    if (document.querySelector(`script[src="${src}"]`)) return
    const s = document.createElement('script')
    s.type = 'module'
    s.src = src
    document.head.appendChild(s)
  }, [])
  return null
}

/** Video YouTube (mã hoặc link bất kỳ dạng): chỉ tải iframe khi bấm. */
export function YouTube({ id, title, className }: { id: string; title?: string; className?: string }) {
  const [play, setPlay] = useState(false)
  const yt = ytId(id)
  if (!yt) return <div className="video empty"><Icon name="video" /> Video sắp có</div>
  return (
    <div className={`video${className ? ` ${className}` : ''}`} data-ev={play ? undefined : 'video'} data-ev-l={yt} role="button" tabIndex={0} aria-label={title ? `Phát video: ${title}` : 'Phát video'} onClick={() => setPlay(true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setPlay(true) }}>
      {play ? (
        <iframe src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen title={title || 'Video hướng dẫn'} />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img loading="lazy" alt={title ? `Video: ${title}` : 'Video hướng dẫn'} src={`https://i.ytimg.com/vi/${yt}/hqdefault.jpg`} />
          <div className="play"><span><Icon name="play" /></span></div>
        </>
      )}
    </div>
  )
}
