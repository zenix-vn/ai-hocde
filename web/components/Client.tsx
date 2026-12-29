'use client'

import { ytId } from '@/lib/video'
import { useEffect, useState } from 'react'
import { flashable, OpenInChrome } from './Flasher'
import { Icon } from './Icon'

/** Trình duyệt này có nạp được firmware không (chỉ biết được ở client). */
export function SerialStatus() {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => setOk(flashable()), [])
  const style = ok === null ? undefined : { color: ok ? 'var(--ok)' : 'var(--warn)' }
  return (
    <div id="serial-status" className="serial-status" style={style} role="status">
      {ok === null && <><Icon name="info" /> Đang kiểm tra trình duyệt…</>}
      {ok === true && <><Icon name="check-circle" /> Trình duyệt của bạn nạp firmware được.</>}
      {ok === false && <><Icon name="alert" /> <span><OpenInChrome /></span></>}
    </div>
  )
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
