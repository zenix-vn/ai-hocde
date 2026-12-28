import { RichText } from '@/components/RichText'
import type { Row } from '@/lib/api'
import { dateVN, formatVnd, lines, priceLabel, safeUrl } from '@/lib/text'
import { rich, resolveIcon, splitLabel } from '@/lib/icons'
import { SerialStatus } from './Client'
import { Icon } from './Icon'
import { AfterFw } from './Nudge'
import Link from 'next/link'
import { AddToCart } from './Cart'
import '@/app/shop.css'

export function Badges({ b }: { b: Row }) {
  const items = [b.chip, b.display, b.flash ? `flash ${b.flash}` : ''].filter(Boolean)
  return <>{items.map((t, i) => <span key={i} className="chip">{t}</span>)}</>
}

export function SerialBox() {
  return (
    <div className="card flash-box">
      <div>
        <SerialStatus />
        <div className="note">Nạp trên web cần Chrome, Edge hoặc Opera trên máy tính. Safari, Firefox và điện thoại chưa hỗ trợ Web Serial — khi đó hãy tải file và nạp bằng công cụ.</div>
      </div>
      <Link className="btn btn-ghost" href="/huong-dan/nap-firmware"><Icon name="book" /> Hướng dẫn cho người mới</Link>
    </div>
  )
}

/** Khung hành động của một firmware (như khung "mua" của trang sản phẩm): nạp trên trình duyệt / nhận qua cửa hàng, rồi tải file. */
export function FwBuyBox({ f }: { f: Row }) {
  const dls = lines(f.downloads, 4)
  if (f.gated) return <FwSale f={f} />
  return (
    <div className="fw-buy">
      {f.manifest ? (
        <section className="flash-panel" aria-label="Nạp firmware trên trình duyệt">
          <div className="flash-head"><span className="flash-ico"><Icon name="bolt" /></span>
            <div><b>Nạp ngay trên trình duyệt</b><small>Không cần tải file hay cài phần mềm</small></div></div>
          <ol className="flash-steps">
            <li>Cắm mạch vào máy tính bằng cáp USB <b>có truyền dữ liệu</b>.</li>
            <li>Bấm <b>“Kết nối &amp; nạp ngay”</b>, chọn cổng của mạch (<code>USB</code>, <code>COM</code> hoặc <code>ttyACM</code>).</li>
            <li>Đợi thanh tiến trình chạy hết. <b>Không rút cáp</b> khi đang nạp.</li>
          </ol>
          <esp-web-install-button manifest={safeUrl(f.manifest)}>
            <button slot="activate" className="btn btn-primary btn-lg btn-block" data-ev="flash" data-ev-t="firmware" data-ev-id={f.id}><Icon name="bolt" /> Kết nối &amp; nạp ngay</button>
            <div slot="unsupported" className="callout warn">Trình duyệt này chưa nạp được. Hãy mở trang bằng <b>Chrome, Edge hoặc Opera trên máy tính</b>, hoặc tải file bên dưới.</div>
            <div slot="not-allowed" className="callout warn">Cần mở trang bằng HTTPS để nạp.</div>
          </esp-web-install-button>
          {f.erase_note && <p className="note" dangerouslySetInnerHTML={{ __html: rich(f.erase_note) }} />}
        </section>
      ) : !dls.length && <div className="callout">Firmware này chưa có bản nạp trên web — sắp cập nhật.</div>}
      {dls.length > 0 && (
        <div className="dl">
          <p className="dl-h">{f.manifest ? 'Hoặc tải file về' : 'Tải về'}</p>
          {dls.map(([label, sub, url, size], i) => {
            const ext = /^https?:\/\//i.test(url)
            const { icon, text } = splitLabel(label)
            return (
              <a key={i} href={safeUrl(url)} {...(ext ? { target: '_blank', rel: 'noopener' } : { download: true })} data-ev="download" data-ev-t="firmware" data-ev-id={f.id} data-ev-l={text}>
                <Icon name={icon || (ext ? 'external' : 'download')} />
                <span>{text}{sub && <small>{sub}</small>}</span>
                <small>{splitLabel(size).text}</small>
              </a>
            )
          })}
        </div>
      )}
      <AfterFw id={Number(f.id)} />
    </div>
  )
}

/** Phần mô tả chi tiết của firmware: giới thiệu, lưu ý, thông số, có gì mới, file rời. */
export function FwDetails({ f }: { f: Row }) {
  const info = lines(f.info, 2)
  const files = lines(f.files, 3)
  return (
    <div className="fw-details">
      <RichText className="fw-sum" html={f.summary} />
      {f.warning && <div className="callout warn" dangerouslySetInnerHTML={{ __html: rich(f.warning) }} />}
      {f.guide_url && <div className="callout"><b>Người mới:</b> làm theo <Link href={safeUrl(f.guide_url)}>hướng dẫn từng bước</Link>.</div>}
      {info.length > 0 && (
        <table className="spec"><tbody>{info.map(([k, v], i) => <tr key={i}><th>{splitLabel(k).text}</th><td dangerouslySetInnerHTML={{ __html: rich(v) }} /></tr>)}</tbody></table>
      )}
      {f.ota_notes && (
        <div className="whatsnew"><h3>Có gì mới ở v{f.version}</h3><p dangerouslySetInnerHTML={{ __html: rich(f.ota_notes) }} /></div>
      )}
      {!f.gated && (files.length > 0 || f.checksums) && (
        <details className="files"><summary>File rời (cho người đã quen)</summary>
          {files.length > 0 && (
            <table><tbody>
              <tr><th>Địa chỉ</th><th>File</th></tr>
              {files.map(([addr, url, note], i) => (
                <tr key={i}><td><code>{addr}</code></td>
                  <td><a href={safeUrl(url)} download data-ev="download" data-ev-t="firmware" data-ev-id={f.id} data-ev-l={url.split('/').pop()}>{url.split('/').pop()}</a>{note && <small> ({note})</small>}</td></tr>
              ))}
            </tbody></table>
          )}
          {f.checksums && <p className="sum" style={{ whiteSpace: 'pre-line' }}>{f.checksums}</p>}
        </details>
      )}
    </div>
  )
}

/** Firmware đang bán/phát qua đơn hàng: hiện giá + nút thêm giỏ thay cho link tải (tải khoá tới khi đơn được xác nhận). */
function FwSale({ f }: { f: Row }) {
  if (!f.sale_pid) return <div className="callout">Firmware này tạm ngừng phân phối.</div>
  const free = f.sale_price <= 0
  return (
    <div className="fw-sale">
      <div className="price">
        <b>{priceLabel(f.sale_price)}</b>
        {f.sale_compare > f.sale_price && <s>{formatVnd(f.sale_compare)}</s>}
      </div>
      <AddToCart id={f.sale_pid} digital free={free} />
      <p className="note">
        {free
          ? 'Miễn phí: bấm “Nhận miễn phí”, xác nhận đơn 0đ và link tải/nạp hiện ngay.'
          : 'Thanh toán bằng chuyển khoản: mã QR và nội dung chuyển khoản được tạo sẵn theo đơn. Link tải/nạp mở sau khi cửa hàng xác nhận đã nhận tiền.'}
        {' '}Đã mua rồi? <Link href="/tra-cuu-don-hang">Tra cứu đơn để tải lại</Link>.
      </p>
    </div>
  )
}
