import type { Row } from '@/lib/api'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { norm } from '@/lib/search'
import { Icon } from './Icon'

/**
 * "Ảnh sản phẩm" của một mạch khi chưa có ảnh thật: bo mạch vẽ bằng CSS. Mạch có màn thì màn hình hiện firmware
 * đang chọn (icon + tên + phiên bản); mạch không màn thì vẽ con chip lớn.
 */
export default function BoardArt({ b, f, size }: { b: Row; f?: Row | null; size?: 'lg' }) {
  const screen = !norm(b.display).includes('khong man')
  const tone = Number(b.id ?? 0) % 4
  const fwName = f ? splitLabel(f.name).text.split(/\s+[—–-]\s+/)[0] : ''
  return (
    <div className={`board-art tone-${tone}${size ? ' lg' : ''}`} aria-hidden="true">
      <div className="ba-pcb">
        <span className="ba-pins l" /><span className="ba-pins r" />
        {screen ? (
          <div className="ba-screen">
            <span className="ba-ico"><Icon name={resolveIcon(f?.icon || b.icon) || 'board'} /></span>
            {f ? <><b>{fwName}</b><small>v{f.version}</small></> : <small>{b.display}</small>}
          </div>
        ) : (
          <div className="ba-chip"><Icon name={resolveIcon(f?.icon || b.icon) || 'chip'} /></div>
        )}
        <span className="ba-label">{b.chip}</span>
        <span className="ba-usb" />
      </div>
    </div>
  )
}
