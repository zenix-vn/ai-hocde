import { rich } from '@/lib/icons'

/** Ba bước nạp, dùng chung cho trang mạch và trang đơn hàng. */
export function FlashSteps() {
  return (
    <ol className="flash-steps">
      <li>Mở trang này bằng <b>Chrome</b> trên máy tính hoặc điện thoại (Android, iPhone cổng USB-C), cắm mạch bằng cáp USB <b>có truyền dữ liệu</b>.</li>
      <li>Bấm <b>“Kết nối &amp; nạp ngay”</b> và chọn mạch trong danh sách.</li>
      <li>Bấm <b>“Đồng ý”</b> và chờ báo xong. Mạch được xoá sạch rồi nạp bản mới, <b>không rút cáp</b> khi đang nạp.</li>
    </ol>
  )
}

/** Cảnh báo riêng của firmware, hiện trong hộp thoại ngay sau khi khách chọn mạch. */
export function FlashNote({ warning, note }: { warning?: string; note?: string }) {
  if (!warning && !note) return null
  return (
    <div slot="note" hidden>
      {warning && <p dangerouslySetInnerHTML={{ __html: rich(warning) }} />}
      {note && <p dangerouslySetInnerHTML={{ __html: rich(note) }} />}
    </div>
  )
}
