# Quy hoạch ai.hocde.vn thành web bán phần cứng + phần mềm

_19/12/2026_

## 1. Hiện trạng kỹ thuật (quan trọng)

| Phần | Ở đâu | Ghi chú |
|---|---|---|
| Web (Next.js 16) | server `/opt/aihd/web` → container `aihd-web-1` (127.0.0.1:18201) | Bản sao + phần mới: `products/ai-hocde/web/` (git cục bộ) |
| API (Go Fiber) | binary `/opt/aihd/deploy/aihd-linux` → `aihd-api-1` | **Không có mã nguồn ở máy Mac lẫn server** (build `-trimpath` từ máy Windows) |
| Dữ liệu | SQLite `/usr/local/lsws/ai.hocde.vn/data/site.db` | bảng boards, firmwares, products, product_categories, orders… |
| `site/` cũ (HTML/PHP) | `products/ai-hocde/site/` | Đã không còn được phục vụ; **đừng chạy `deploy.sh`** |

## 2. Kiến trúc thông tin (sitemap)

```
Header tầng 1:  Logo · [Tìm mạch, firmware, kit, vỏ in 3D…] · Giao diện · Tài khoản · Giỏ · [Nạp firmware]
Header tầng 2:  Cửa hàng ▾ · Firmware theo mạch ▾ · Hướng dẫn ▾ · Video · Hỏi đáp

/                      Trang chủ: 2 lối vào — "Tôi đã có mạch → nạp firmware" / "Tôi muốn mua → cửa hàng"
/cua-hang              Lọc: danh mục · dùng với mạch · loại (phần cứng / số) · sắp xếp · từ khoá
/cua-hang?c=<danh-muc> Bộ kit · Mạch ESP32 · Linh kiện & màn hình · Vỏ & phụ kiện in 3D · Sản phẩm hoàn thiện · Firmware/Phần mềm
/san-pham/<slug>       Trang sản phẩm + gói mua cùng + firmware tương thích + liên quan theo nhóm
/firmware              Tìm firmware theo mạch
/mach/<slug>?fw=<fw>   Trang nạp: chọn firmware → nạp → "Chưa có mạch? Mua bộ chạy được ngay"
/tim-kiem?q=           Tìm chung sản phẩm + firmware + mạch (không dấu vẫn khớp)
/gio-hang              Giỏ + "Hoàn thiện bộ của bạn" + "Firmware dùng được cho mạch trong giỏ"
/thanh-toan, /don-hang, /tra-cuu-don-hang, /tai-khoan, /huong-dan/*
```

## 3. Hiển thị chéo — quy tắc

Mọi sản phẩm được quy về **mạch** (board) mà nó chạy trên / vừa với. Đó là trục nối mọi thứ:

```
 firmware ──chạy trên──▶ MẠCH ◀──là/chứa── mạch rời, bộ kit, sản phẩm hoàn thiện
                          ▲
                          └──vừa với── vỏ in 3D, linh kiện, cáp, màn hình…
```

| Người dùng đang ở | Hiện gì | Vị trí |
|---|---|---|
| Trang nạp firmware `/mach/…?fw=` | Bộ kit → mạch → vỏ in 3D **đúng firmware đó** → linh kiện | Ngay dưới nút "Kết nối & nạp", sau đó lưới "Thêm phụ kiện" |
| Trang sản phẩm phần cứng | Nhắc "N firmware miễn phí" → gói **Thường được mua cùng** (tick chọn, tổng tiền, thêm 1 nút) → danh sách firmware tương thích → liên quan theo nhóm | Dưới nút mua và dưới mô tả |
| Trang sản phẩm firmware | "Chưa có phần cứng?" — kit, mạch, vỏ, linh kiện | Ngay dưới nút nhận/mua |
| Giỏ hàng | Đồ còn thiếu cho các mạch trong giỏ (không mời mua mạch thứ hai cho cùng mạch) + firmware nạp được cho mạch đã mua | Dưới giỏ |
| Tìm kiếm | Kết quả chia nhóm sản phẩm / firmware / mạch | `/tim-kiem` |

Thứ tự ưu tiên: liên kết tay (100) > đồ dành riêng cho đúng firmware (70) > cùng mạch (40); hết hàng xuống cuối.
Mạch, kit, sản phẩm hoàn thiện **thay thế nhau**: gói mua cùng chỉ chứa một trong ba.

## 4. Admin cần làm (không cần sửa code)

1. **Tạo danh mục**: vai trò của sản phẩm được đoán theo tên/slug danh mục:

   | Danh mục (gợi ý slug) | Vai trò |
   |---|---|
   | `kit-…` (Bộ kit, Kit robot AI) | Bộ kit |
   | `mach-esp32` | Mạch |
   | `in-3d` (Vỏ & phụ kiện in 3D) | Vỏ in 3D |
   | `linh-kien`, `man-hinh-phu-kien` | Linh kiện |
   | `san-pham-hoan-thien` | Sản phẩm hoàn thiện |
   | `phan-mem` | Phần mềm |
   | `firmware` | Firmware (sản phẩm số) |

2. **Mỗi sản phẩm phần cứng chọn "Mạch"** (board_id) nếu nó là / chứa / vừa đúng một mạch.
3. **Quan hệ nhiều-nhiều** — thêm một dòng ẩn vào ô *Thông số* (dòng bắt đầu bằng `#` không hiện ra trang):

   ```
   # Liên quan: zenix-desk-clock
   # Liên quan: esp32-c3-st7789v-24, esp32-c3-led-ws2812
   # Liên quan: cap-usb-c-data, vo-in-3d-dong-ho
   ```
   Mỗi slug có thể là slug **firmware** (vỏ/giá đỡ dành riêng firmware đó), **mạch** (linh kiện vừa nhiều mạch) hoặc **sản phẩm** (hay mua kèm; tự hai chiều).
4. Đặt "Cửa hàng" và "Firmware theo mạch" lên đầu menu là tự động; các mục còn lại giữ thứ tự admin.

## 5. Đã làm (trong `products/ai-hocde/web`, chưa triển khai)

- `lib/cross.ts` — bộ máy gợi ý (đồ thị sản phẩm ⇄ firmware ⇄ mạch, cache 60 giây).
- `components/Bundle.tsx` (gói mua cùng), `components/Cross.tsx` (khung phần cứng, danh sách firmware, lưới liên quan), `components/CartCross.tsx`, `app/xhr/goi-y/route.ts`.
- Header 2 tầng + ô tìm kiếm + menu Cửa hàng thả xuống theo danh mục; footer liệt kê danh mục.
- `/tim-kiem`; bộ lọc "Dùng với mạch" và "Loại hàng" ở `/cua-hang`.
- Thêm icon `cube`, `tag`. Tự đổi về trang cũ nếu bộ máy gợi ý lỗi.
- Thử cục bộ: `node scripts/mock-api.mjs` (dữ liệu thật + 9 sản phẩm phần cứng mẫu), rồi `API_URL=http://127.0.0.1:18080 npx next dev`, mở **http://localhost:3000**.

## 6. Cần mã nguồn Go (giai đoạn sau)

| Việc | Lý do |
|---|---|
| Bảng `product_links(product_id, target_type, target_id, kind)` + ô chọn trong admin | Thay quy ước `# Liên quan:` bằng giao diện chọn; chặn slug gõ sai |
| Trả `specs`/liên kết trong `/api/shop/products` | Hiện Next phải gọi chi tiết từng sản phẩm để dựng đồ thị |
| Trường `type` cho sản phẩm (kit/mạch/vỏ/…) | Không phải đoán theo tên danh mục |
| Giảm giá theo gói (mua kèm giảm X%) | Tăng giá trị đơn |
| Biến thể (màu vỏ, có/không pin, đã hàn/chưa hàn) | Đặc thù hàng in 3D, kit |
| `/api/search` chung + gợi ý khi gõ | Thay tìm trong bộ nhớ của Next |
| Đánh giá / ảnh khách gửi; "đã nạp firmware X" gắn với đơn | Tin cậy, chăm sóc sau bán |

## 7. Triển khai web (khi đồng ý)

```bash
# sao lưu bản đang chạy
ssh zenix-server 'cd /opt/aihd && sudo tar czf web-backup-$(date +%Y%m%d-%H%M%S).tgz web'
# chép mã (không xoá file chỉ có trên server, không chép mock)
rsync -az --exclude node_modules --exclude .next --exclude .git --exclude 'scripts/mock*' \
  --rsync-path="sudo rsync" products/ai-hocde/web/ zenix-server:/opt/aihd/web/
ssh zenix-server 'cd /opt/aihd/deploy && sudo docker compose up -d --build web'
```
Không cần đụng tới API Go, DB hay firmware.
