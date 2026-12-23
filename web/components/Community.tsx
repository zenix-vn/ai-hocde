import type { Seller } from '@/lib/seller'
import { Icon } from './Icon'

/*
 * Nhóm cộng đồng Facebook (Cài đặt → Người bán → "Nhóm cộng đồng Facebook"). Để trống trong cài đặt = không hiện.
 *   band: khối lớn ở trang chủ   ·   box: hộp nhỏ ở cột bên bài viết / công thức build
 */
export default function Community({ x, variant = 'band', topic }: { x?: Seller | null; variant?: 'band' | 'box'; topic?: string }) {
  if (!x?.community) return null
  const name = x.communityName || 'Cộng đồng Maker Việt Nam'
  if (variant === 'box') {
    return (
      <div className="card kb-box cm-box">
        <h2><span className="cm-ico sm"><Icon name="users" /></span>{name}</h2>
        <p>{topic ? `Hỏi đáp, khoe thành quả ${topic} và học hỏi cùng các bạn làm maker khắp Việt Nam.` : 'Hỏi đáp, khoe sản phẩm tự làm và học hỏi cùng các bạn làm maker khắp Việt Nam.'}</p>
        <a className="btn btn-ghost btn-block cm-btn" href={x.community} target="_blank" rel="noopener" data-ev="community" data-ev-l="box">
          <Icon name="users" /> Tham gia nhóm Facebook
        </a>
      </div>
    )
  }
  return (
    <section id="cong-dong" className="cm-band">
      <div className="wrap">
        <div className="cm-card">
          <span className="cm-ico"><Icon name="users" /></span>
          <div className="cm-txt">
            <span className="eyebrow-t">Cộng đồng</span>
            <h2>{name}</h2>
            <p>Nơi các bạn làm ESP32, robot AI, đồ chơi điện tử hỏi đáp mỗi ngày: hỏi lỗi nạp firmware, khoe sản phẩm tự build, chia sẻ code, mạch và kinh nghiệm — miễn phí.</p>
            <ul className="cm-points">
              <li><Icon name="chat" /> Hỏi là có người trả lời</li>
              <li><Icon name="cube" /> Khoe & xem sản phẩm tự build</li>
              <li><Icon name="bolt" /> Firmware, mẹo mới nhất</li>
            </ul>
          </div>
          <a className="btn btn-primary btn-lg cm-btn" href={x.community} target="_blank" rel="noopener" data-ev="community" data-ev-l="home">
            <Icon name="users" /> Tham gia nhóm Facebook <Icon name="external" />
          </a>
        </div>
      </div>
    </section>
  )
}
