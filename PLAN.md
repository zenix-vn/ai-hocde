# Kế hoạch xây dựng ai.hocde.vn

Trang hỗ trợ robot AI và đồ chơi chatbot giọng nói (kiểu xiaozhi) chạy trên ESP32, Raspberry Pi và các bo mạch mở. Người dùng nạp firmware online, xem hướng dẫn, video và thử nghiệm trong sân chơi.

## Hiện trạng (27/11/2026)

| Hạng mục | Trạng thái |
|---|---|
| DNS `ai.hocde.vn` → 107.155.65.224 | ✅ |
| Vhost OpenLiteSpeed `aihocde` (static) | ✅ `/usr/local/lsws/conf/vhosts/ai.hocde.vn/` |
| SSL Let's Encrypt (ECDSA, tự gia hạn, hook `lswsctrl reload`) | ✅ hết hạn 24/02/2027, tự renew |
| HTTP → HTTPS 301, HSTS | ✅ |
| Landing page | ✅ `site/index.html` → `/usr/local/lsws/ai.hocde.vn/html/` |
| Deploy | `./deploy.sh` (rsync) |

Backup config gốc: `/usr/local/lsws/conf/httpd_config.conf.bak-<timestamp>`.

## Kiến trúc đề xuất

- **Frontend tĩnh** (Astro hoặc Vite + vanilla/React) → build ra `html/`, phục vụ trực tiếp bởi OLS. Nhanh, rẻ, dễ cache.
- **Trình nạp firmware**: [ESP Web Tools](https://esphome.github.io/esp-web-tools/) (dùng `esptool-js` + Web Serial). Mỗi firmware có 1 file `manifest.json` mô tả chip + các file `.bin` và offset. Cần HTTPS (đã có).
- **Lưu firmware**: thư mục `/firmware/<san-pham>/<version>/` trên server (hoặc Cloudflare R2 nếu lưu lượng lớn). Có `latest` trỏ về bản mới nhất.
- **Backend nhỏ (giai đoạn 3)**: container Docker sau OLS proxy (giống kindle.zenix.vn) cho: quản trị firmware, thống kê lượt nạp, tài khoản, lưu cấu hình robot.
- **Video**: YouTube embed dạng "lite" (chỉ tải iframe khi bấm) để trang nhẹ.

## Lộ trình

### Giai đoạn 1 — Trình nạp firmware (1–2 tuần)
1. Chuẩn hoá danh sách sản phẩm: tên, ảnh, loại chip (ESP32-S3/C3/C6…), sơ đồ chân, firmware tương ứng.
2. Build firmware cho từng mẫu (từ mã nguồn mở xiaozhi-esp32 hoặc firmware riêng) → xuất `merged.bin` hoặc bộ bootloader/partition/app.
3. Viết `manifest.json` cho từng sản phẩm; trang `/flash/` có dropdown chọn sản phẩm + nút `<esp-web-install-button>`.
4. Tùy chọn "Xoá sạch flash" và "Giữ cấu hình".
5. Hướng dẫn xử lý lỗi: driver CH340/CP2102, giữ nút BOOT, cáp chỉ sạc.
6. Kiểm tra thực tế trên Chrome/Edge – Windows/macOS/Linux với từng mạch.

### Giai đoạn 2 — Hướng dẫn & video (song song)
1. Trang hướng dẫn theo sản phẩm: `/huong-dan/<san-pham>/` — lắp ráp, nạp, cấu hình Wi-Fi, kích hoạt thiết bị, đổi giọng/tính cách.
2. Viết bằng Markdown (Astro content collections) để dễ thêm bài.
3. Quay video YouTube, nhúng vào từng bài + trang tổng hợp video (playlist).
4. FAQ, trang "Khắc phục sự cố".

### Giai đoạn 3 — Sân chơi (2–4 tuần)
1. **Serial Monitor online** (Web Serial) — xem log thiết bị, gửi lệnh.
2. **Tạo tính cách robot**: form đặt tên, giọng, lời chào, prompt hệ thống → ghi xuống thiết bị (NVS) qua Serial hoặc qua máy chủ.
3. **Thử chatbot trên trình duyệt** (micro + loa của máy tính) để người dùng trải nghiệm trước khi mua.
4. **Thư viện dự án** cộng đồng.

### Giai đoạn 4 — Vận hành & mở rộng
- Tài khoản người dùng, gắn thiết bị (device ID) với tài khoản.
- Thống kê lượt nạp theo sản phẩm/phiên bản, báo lỗi nạp.
- Cập nhật OTA, thông báo phiên bản mới.
- Hỗ trợ Raspberry Pi: tải image, hướng dẫn Raspberry Pi Imager.
- SEO: sitemap, Open Graph, schema.org cho bài hướng dẫn.

## Thông tin cần từ bạn
- Danh sách sản phẩm/mạch đang bán + ảnh.
- File firmware (`.bin`) hoặc repo mã nguồn để build; firmware dùng máy chủ AI nào.
- Link/ID các video YouTube.
- Logo, màu thương hiệu (nếu khác hiện tại).
