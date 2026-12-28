'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { FlasherScript } from './Client'
import { safeUrl } from '@/lib/text'
import { rich, splitLabel } from '@/lib/icons'
import { Icon } from './Icon'
import { AfterFw } from './Nudge'
import '@/app/shop.css'

export interface Deliver {
  id?: number; name: string; icon: string; version: string; guide_url: string; manifest: string; erase_note: string; checksums: string
  downloads: { label: string; sub: string; url: string; size: string }[]
  files: { addr: string; url: string; note: string; name: string }[]
}

/** Web Serial chỉ có trên Chrome/Edge/Opera (máy tính). null = chưa kiểm tra (SSR). */
function useSerial(): boolean | null {
  const [ok, setOk] = useState<boolean | null>(null)
  useEffect(() => setOk('serial' in navigator), [])
  return ok
}

/**
 * Khu nhận firmware của một đơn đã mua/nhận. Cách chính: NẠP THẲNG từ trình duyệt qua USB (không cần tải file/cài công cụ).
 * Tải file chỉ là phương án phụ cho trình duyệt không hỗ trợ hoặc người đã quen công cụ riêng. Link đã gắn token của đơn.
 */
export default function FwDelivery({ d }: { d: Deliver }) {
  const serial = useSerial()
  const canFlash = !!d.manifest
  const hasFiles = d.downloads.length > 0 || d.files.length > 0 || !!d.checksums
  return (
    <div className="card fw-deliver">
      {canFlash && <FlasherScript />}
      <h3>{splitLabel(d.name).text}{d.version && <small className="muted"> · v{d.version}</small>}</h3>

      {canFlash && (
        <section className="flash-panel" aria-label="Nạp firmware trên trình duyệt">
          <div className="flash-head"><span className="flash-ico"><Icon name="bolt" /></span>
            <div><b>Nạp ngay trên trình duyệt</b><small>Không cần tải file hay cài phần mềm</small></div></div>
          <ol className="flash-steps">
            <li>Cắm mạch vào máy tính bằng cáp USB <b>có truyền dữ liệu</b>.</li>
            <li>Bấm <b>“Kết nối &amp; nạp ngay”</b>, chọn cổng của mạch (tên có <code>USB</code>, <code>COM</code> hoặc <code>ttyACM</code>).</li>
            <li>Đợi thanh tiến trình chạy hết (khoảng 1–2 phút). <b>Không rút cáp</b> khi đang nạp.</li>
          </ol>
          {serial === false ? (
            <div className="callout warn" role="alert">
              Trình duyệt này chưa hỗ trợ nạp trực tiếp (Web Serial). Hãy mở trang này bằng <b>Chrome, Edge hoặc Opera trên máy tính</b>
              — điện thoại, Safari và Firefox chưa nạp được. Hoặc dùng phần “Tải file” bên dưới.
            </div>
          ) : (
            <esp-web-install-button manifest={d.manifest}>
              <button slot="activate" className="btn btn-primary btn-lg btn-block" data-ev="flash" data-ev-t="firmware" data-ev-id={d.id}><Icon name="bolt" /> Kết nối &amp; nạp ngay</button>
              <span slot="unsupported" className="btn btn-ghost btn-block">Trình duyệt này không nạp được — dùng Chrome hoặc Edge</span>
              <span slot="not-allowed" className="btn btn-ghost btn-block">Cần mở trang bằng HTTPS</span>
            </esp-web-install-button>
          )}
          {d.erase_note && <p className="note" dangerouslySetInnerHTML={{ __html: rich(d.erase_note) }} />}
          <p className="note">Không thấy cổng? Thử cáp khác, hoặc giữ nút <b>BOOT</b> rồi cắm USB và bấm lại. {d.guide_url && <>Người mới: xem <Link href={safeUrl(d.guide_url)}>hướng dẫn từng bước</Link>.</>}</p>
        </section>
      )}

      {hasFiles && (
        <details className="files flash-dl" open={!canFlash || serial === false}>
          <summary>{canFlash ? 'Tải file về (nạp bằng công cụ khác)' : 'Tải file về'}</summary>
          {d.downloads.length > 0 && (
            <div className="dl">
              {d.downloads.map((x, i) => {
                const ext = /^https?:\/\//i.test(x.url)
                const { icon, text } = splitLabel(x.label)
                return (
                  <a key={i} href={safeUrl(x.url)} {...(ext ? { target: '_blank', rel: 'noopener' } : { download: true })} data-ev="download" data-ev-t="firmware" data-ev-id={d.id}>
                    <Icon name={icon || (ext ? 'external' : 'download')} />
                    <span>{text}{x.sub && <small>{x.sub}</small>}</span>
                    <small>{splitLabel(x.size).text}</small>
                  </a>
                )
              })}
            </div>
          )}
          {d.files.length > 0 && (
            <table><tbody>
              <tr><th>Địa chỉ</th><th>File</th></tr>
              {d.files.map((x, i) => (
                <tr key={i}><td><code>{x.addr}</code></td><td><a href={safeUrl(x.url)} download data-ev="download" data-ev-t="firmware" data-ev-id={d.id} data-ev-l={x.name}>{x.name}</a>{x.note && <small> ({x.note})</small>}</td></tr>
              ))}
            </tbody></table>
          )}
          {d.checksums && <p className="sum" style={{ whiteSpace: 'pre-line' }}>{d.checksums}</p>}
        </details>
      )}
      <AfterFw id={d.id} />
    </div>
  )
}
