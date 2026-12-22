# ai.hocde – Lấy hàng Taobao (Chrome extension)

Admin lướt Taobao/Tmall, chọn sản phẩm → extension lấy ảnh, thông số, phân loại, giá nhập (¥) → gửi về ai.hocde thành **nháp** → tự dịch tiếng Việt → admin sửa và **Duyệt** ở `/admin/taobao` (tạo sản phẩm ẩn/hiện, ảnh tải về `/uploads/sp/<slug>/`).

## Cài
1. `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn thư mục này.
2. Đăng nhập quản trị → **Nhập hàng Taobao** → **Cài đặt & extension** → **Kết nối extension với site này** (hoặc chép mã kết nối dán vào Tuỳ chọn của extension).
3. Dịch bằng AI dùng chung key OpenRouter + model của **Trợ lý AI**; chưa cài thì dùng dịch máy Google (không viết mô tả).

## Dùng
- Trang sản phẩm (`item.taobao.com`, `detail.tmall.com`): nút **ai.hocde** ở cạnh phải → chọn ảnh, ghi chú → **Gửi về ai.hocde (nháp)**.
- Trang tìm kiếm/danh sách: rê chuột lên sản phẩm → **＋ Lấy về** (mở tab nền, đọc xong tự đóng; nếu Taobao bắt đăng nhập/xác minh thì tab giữ lại).

## Cấu trúc
| File | Việc |
|---|---|
| `inject.js` | MAIN world, `document_start`: bắt phản hồi API chi tiết sản phẩm (mtop, fetch/XHR/JSONP) — chỉ giữ trong trang |
| `extract.js` | Chuyển dữ liệu (JSON gốc, thiếu thì đọc DOM) → định dạng `tbRaw` |
| `content.js` | Nút/bảng xem trước trên trang, nút "＋ Lấy về", chế độ tự động `#aihd-auto` |
| `background.js` | Gọi API `/api/taobao/*` với `Authorization: Bearer <mã>`, mở tab nền |
| `connect.js` | Trên `/admin/*`: nhận mã kết nối từ trang quản trị |

API phía server: `server/taobao.go` (repo ai-hocde-server). Taobao hay đổi giao diện: nếu đọc thiếu, sửa bộ chọn trong `extract.js` (`fromDom`) hoặc khoá JSON trong `fromJson`.
