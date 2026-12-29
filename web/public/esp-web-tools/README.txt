ESP Web Tools 10.5.2 (Apache-2.0) — tự host để không phụ thuộc CDN. Nguồn: https://github.com/esphome/esp-web-tools

Việt hoá: các tệp install-dialog / no-port-picked / install-button / port đã được vá chuỗi sang tiếng Việt
(đầu tệp có dấu /*vi*/). Khi nâng cấp thư viện: tải bản mới, chạy lại
  python -X utf8 web/scripts/vi-esp-web-tools.py
(script sẽ báo lỗi nếu chuỗi gốc đổi, cần rà lại bản dịch).

Script trên cũng thêm export Transport, ESPLoader, resetBoard vào install-dialog để trình nạp của site (web/lib/flasher.ts)
dùng chung lõi esptool-js. Sửa lại tệp đó thì tăng số ?v= trong flasher.ts.
