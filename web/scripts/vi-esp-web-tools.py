# Việt hoá ESP Web Tools (bản tự host trong web/public/esp-web-tools/).
# Chạy lại sau khi cập nhật thư viện:  python -X utf8 web/scripts/vi-esp-web-tools.py
# Mỗi quy tắc phải khớp đúng số lần mong đợi; sai là dừng (thư viện đổi → cần rà lại bản dịch).
import re, sys, pathlib

D = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'esp-web-tools'

def apply(fname, rules):
    p = D / fname
    s = p.read_text(encoding='utf-8')
    if s.startswith('/*vi*/'):
        print('BỎ QUA (đã Việt hoá)', fname); return
    for kind, old, new, n in rules:
        if kind == 'str':
            pat = r'\s+'.join(re.escape(w) for w in old.split())
        else:
            pat = old
        s, c = re.subn(pat, lambda m: new, s)
        if c != n:
            sys.exit(f'{fname}: /{old[:70]}/ khớp {c} lần (mong {n})')
    p.write_text('/*vi*/' + s, encoding='utf-8')
    print('OK', fname, len(rules), 'quy tắc')

BTN = lambda en, vi, n: ('re', r'>\s*' + re.escape(en) + r'\s*</ew-text-button>', f'>{vi}</ew-text-button>', n)

apply('install-dialog-ChRWE6GU.js', [
    # ── màn hình chính sau khi kết nối ──
    ('str', 'Connected to ${this._info.name}', 'Đã kết nối với ${this._info.name}', 1),
    ('str', '`Update ${this._manifest.name}`', '`Cập nhật ${this._manifest.name}`', 1),
    ('str', 'Install ${this._manifest.name}', 'Nạp ${this._manifest.name}', 2),
    ('str', '>Visit Device<', '>Mở trang của thiết bị<', 2),
    ('str', '>Add to Home Assistant<', '>Thêm vào Home Assistant<', 2),
    ('str', '"Change Wi-Fi":"Connect to Wi-Fi"', '"Đổi Wi-Fi":"Kết nối Wi-Fi"', 1),
    ('str', 'Logs & Console', 'Nhật ký & Console', 2),
    ('str', '>Fund Development<', '>Ủng hộ phát triển<', 1),
    ('str', 'Erase User Data', 'Xoá dữ liệu người dùng', 3),
    ('str', '["Error",r', '["Lỗi",r', 1),
    BTN('Close', 'Đóng', 1),
    # ── Wi-Fi ──
    ('str', '"Configure Wi-Fi"', '"Cài đặt Wi-Fi"', 1),
    ('str', '"Trying to connect"', '"Đang kết nối"', 1),
    ('str', "The connected device has Wi-Fi turned off, so it can't be configured right now.<br />Enable the device's Wi-Fi, then try again.",
            'Thiết bị đang tắt Wi-Fi nên chưa cài đặt được.<br />Hãy bật Wi-Fi của thiết bị rồi thử lại.', 1),
    ('str', '"Scanning for networks"', '"Đang quét mạng Wi-Fi"', 1),
    ('str', '"Unable to connect"', '"Không kết nối được"', 1),
    ('str', '"Timeout"', '"Hết thời gian chờ"', 1),
    ('str', '`Unknown error (${this._client.error})`', '`Lỗi không xác định (${this._client.error})`', 1),
    ('str', 'Connect your device to the network to start using it.', 'Kết nối thiết bị vào mạng Wi-Fi để bắt đầu sử dụng.', 1),
    ('str', 'label="Network"', 'label="Mạng Wi-Fi"', 1),
    ('str', 'Join other…', 'Chọn mạng khác…', 1),
    ('str', 'label="Network Name"', 'label="Tên mạng Wi-Fi"', 1),
    ('str', 'label="Password"', 'label="Mật khẩu"', 1),
    ('str', '"Skip":"Back"', '"Bỏ qua":"Quay lại"', 1),
    BTN('Connect', 'Kết nối', 1),
    ('str', 'label="Device connected to the network!"', 'label="Thiết bị đã kết nối vào mạng Wi-Fi!"', 1),
    ('re', r'>Skip</div>', '>Bỏ qua</div>', 1),
    BTN('Continue', 'Tiếp tục', 1),
    # ── hỏi xoá / xác nhận nạp ──
    ('str', 'Do you want to erase the device before installing ${this._manifest.name}? All data on the device will be lost.',
            'Bạn có muốn xoá thiết bị trước khi nạp ${this._manifest.name}? Toàn bộ dữ liệu trên thiết bị sẽ bị mất.', 1),
    ('re', r'Erase device\s*</label>', 'Xoá thiết bị (khuyên chọn khi nạp lần đầu)</label>', 1),
    BTN('Next', 'Tiếp', 2),
    ('re', r'>\s*Back\s*</ew-text-button>', '>Quay lại</ew-text-button>', 5),
    ('str', 'Do you want to reset your device and erase all user data from your device?', 'Bạn có muốn đặt lại thiết bị và xoá toàn bộ dữ liệu người dùng?', 1),
    ('str', 't="Confirm Installation"', 't="Xác nhận nạp firmware"', 1),
    ('str', '"update to":"install"', '"cập nhật lên":"nạp"', 1),
    ('str', 'Your device is running ${this._info.firmware}&nbsp;${this._info.version}.', 'Thiết bị đang chạy ${this._info.firmware}&nbsp;${this._info.version}.', 1),
    ('str', 'Do you want to ${s} ${this._manifest.name}&nbsp;${this._manifest.version}?', 'Bạn có muốn ${s} ${this._manifest.name}&nbsp;${this._manifest.version} không?', 1),
    ('str', 'All data on the device will be erased.', 'Toàn bộ dữ liệu trên thiết bị sẽ bị xoá.', 1),
    ('re', r'\$\{this\._confirmInstall\}>\s*Install\s*</ew-text-button>', '${this._confirmInstall}>Nạp ngay</ew-text-button>', 1),
    # ── tiến trình nạp ──
    ('str', 't="Installing"', 't="Đang nạp firmware"', 3),
    ('str', 's="Wrapping up"', 's="Đang hoàn tất"', 1),
    ('str', 's="Installing"', 's="Đang nạp"', 1),
    ('str', '_renderProgress("Erasing")', '_renderProgress("Đang xoá")', 1),
    ('str', '_renderProgress("Preparing installation")', '_renderProgress("Đang chuẩn bị nạp")', 1),
    ('str', '_renderProgress("Connecting")', '_renderProgress("Đang kết nối")', 1),
    ('str', 'This will take ${"ESP8266"===this._installState.chipFamily?"a minute":"2 minutes"}.', 'Việc này mất khoảng ${"ESP8266"===this._installState.chipFamily?"1 phút":"2 phút"}.', 1),
    ('str', 'Keep this page visible for fastest installation.', 'Giữ trang này hiển thị và <b>không rút cáp USB</b> để nạp nhanh và an toàn.', 1),
    ('str', 'label="Installation complete!"', 'label="Nạp firmware xong!"', 1),
    ('str', 't="Installation failed"', 't="Nạp firmware thất bại"', 1),
    # ── nhật ký ──
    ('re', r'>\s*Reset Device\s*</ew-text-button>', '>Khởi động lại mạch</ew-text-button>', 1),
    ('re', r'>\s*Download Logs\s*</ew-text-button>', '>Tải nhật ký</ew-text-button>', 1),
    ('str', '["Logs",t]', '["Nhật ký",t]', 1),
    # ── thông báo lỗi / trạng thái của bộ nạp ──
    ('str', '"Disconnected"', '"Mất kết nối"', 1),
    ('str', 'Serial port is not readable/writable. Close any other application using it and try again.', 'Không đọc/ghi được cổng USB. Hãy đóng ứng dụng khác đang dùng cổng này (Arduino, PlatformIO, Serial Monitor…) rồi thử lại.', 1),
    ('str', 'Serial port is not ready. Close any other application using it and try again.', 'Cổng USB chưa sẵn sàng. Hãy đóng ứng dụng khác đang dùng cổng này rồi thử lại.', 1),
    ('str', 'Failed to download manifest', 'Không tải được tệp manifest của firmware', 1),
    ('str', '"Initializing..."', '"Đang khởi tạo..."', 1),
    ('str', 'Failed to initialize. Try resetting your device or holding the BOOT button while clicking INSTALL.',
            'Không khởi tạo được. Hãy thử rút cáp cắm lại, hoặc giữ nút BOOT trên mạch rồi bấm “Kết nối & nạp ngay” lại.', 1),
    ('str', '`Initialized. Found ${o}`', '`Đã nhận diện chip ${o}`', 1),
    ('str', '`Your ${o} board is not supported.`',
            '`Mạch của bạn dùng chip ${o}, nhưng firmware này chỉ dành cho ${[...new Set(s.builds.map((t=>t.chipFamily)))].join(", ")}. Hãy chọn đúng firmware cho loại mạch của bạn — không nạp nhầm để tránh làm hỏng mạch.`', 1),
    ('str', '"Preparing installation..."', '"Đang chuẩn bị nạp..."', 1),
    ('str', '`Downloading firmware ${t.path} failed: ${i.status}`', '`Tải tệp firmware ${t.path} thất bại (mã ${i.status})`', 1),
    ('str', '"Installation prepared"', '"Đã chuẩn bị xong"', 1),
    ('str', '"Erasing device..."', '"Đang xoá thiết bị..."', 1),
    ('str', '"Device erased"', '"Đã xoá thiết bị"', 1),
    ('str', '"Writing progress: 0%"', '"Tiến độ ghi: 0%"', 1),
    ('str', '`Writing progress: ${r}%`', '`Tiến độ ghi: ${r}%`', 1),
    ('str', '"Writing complete"', '"Đã ghi xong"', 1),
    ('str', '"All done!"', '"Hoàn tất!"', 1),
])

apply('no-port-picked-DPUnbpty.js', [
    ('str', '>No port selected<', '>Chưa chọn cổng<', 1),
    ('str', "If you didn't select a port because you didn't see your device listed, try the following steps:",
            'Nếu bạn chưa chọn cổng vì không thấy mạch trong danh sách, hãy thử các bước sau:', 1),
    ('str', 'Make sure that the device is plugged into this phone or tablet. Most phones need a USB OTG adapter or a USB-C cable to connect to a device.',
            'Hãy chắc mạch đã cắm vào điện thoại/máy tính bảng này. Phần lớn điện thoại cần đầu chuyển USB OTG hoặc cáp USB-C.', 1),
    ('str', 'Make sure that the device is connected to this computer (the one that runs the browser that shows this website)',
            'Hãy chắc mạch đã được cắm vào chính máy tính đang mở trang web này.', 1),
    ('str', 'Most devices have a tiny light when it is powered on. If yours has one, make sure it is on.',
            'Hầu hết mạch có đèn nhỏ báo nguồn. Nếu mạch của bạn có, hãy kiểm tra đèn đã sáng chưa.', 1),
    ('str', 'Make sure that the USB cable you use can be used for data and is not a power-only cable.',
            'Dùng cáp USB <b>có truyền dữ liệu</b>, không phải cáp chỉ để sạc. Thử đổi cáp hoặc cổng USB khác.', 1),
    ('str', 'If you are using a Linux flavor, make sure that your user is part of the <code>dialout</code> group so it has permission to access the device.',
            'Nếu dùng Linux, hãy thêm tài khoản của bạn vào nhóm <code>dialout</code> để có quyền truy cập thiết bị.', 1),
    ('str', 'sudo usermod -a -G dialout YourUserName', 'sudo usermod -a -G dialout TênNgườiDùng', 1),
    ('str', 'You may need to log out & back in or reboot to activate the new group access.',
            'Có thể cần đăng xuất rồi đăng nhập lại (hoặc khởi động lại) để quyền có hiệu lực.', 1),
    ('str', "No drivers are needed on Android. If your device still isn't listed, its USB chip may not be supported on Android yet. Try again from a computer instead.",
            'Android không cần cài driver. Nếu vẫn không thấy mạch, chip USB của mạch có thể chưa được Android hỗ trợ — hãy thử trên máy tính.', 1),
    ('str', 'Make sure you have the right drivers installed. Below are the drivers for common chips used in ESP devices:',
            'Hãy chắc đã cài đúng driver. Dưới đây là driver cho các chip USB thường gặp trên mạch ESP:', 1),
    ('str', 'CP2102 drivers:', 'Driver CP2102:', 1),
    ('str', 'CH342, CH343, CH9102 drivers:', 'Driver CH342, CH343, CH9102:', 1),
    ('str', 'CH340, CH341 drivers:', 'Driver CH340, CH341:', 1),
    ('str', '(download via blue button with ${s} icon)', '(tải bằng nút màu xanh có biểu tượng ${s})', 2),
    ('str', '>Windows & Mac<', '>Windows và Mac<', 1),
    ('str', '>Cancel</ew-text-button>', '>Huỷ</ew-text-button>', 1),
    ('re', r'>\s*Try Again\s*</ew-text-button>', '>Thử lại</ew-text-button>', 1),
    ('str', '>Close</ew-text-button>', '>Đóng</ew-text-button>', 1),
])

apply('port-3AmrEwYL.js', [
    ('str', '"The port is not open."', '"Cổng chưa mở."', 1),
])

apply('install-button.js', [
    ('str', 'Your browser does not support installing things on ESP devices. Use Mozilla Firefox, Google Chrome, Microsoft Edge or Google Chrome on Android.',
            'Trình duyệt này chưa hỗ trợ nạp trực tiếp cho mạch ESP. Hãy dùng Google Chrome hoặc Microsoft Edge trên máy tính.', 1),
    ('str', 'You can only install ESP devices on HTTPS websites or on the localhost.', 'Chỉ nạp được khi trang web chạy bằng HTTPS (hoặc localhost).', 1),
    ('str', 'i.innerText="Connect"', 'i.innerText="Kết nối"', 1),
    ('str', 'alert(`Error: ${e.message}`)', 'alert(`Lỗi: ${e.message}`)', 1),
])

# ── mở lõi nạp cho trình nạp riêng của site (web/lib/flasher.ts) ──
# Tên lớp đã bị rút gọn nên dò theo chỗ dùng trong hàm nạp gốc, không ghi cứng.
def expose(fname):
    p = D / fname
    s = p.read_text(encoding='utf-8')
    if ' as ESPLoader' in s:
        print('BỎ QUA (đã mở lõi nạp)', fname); return
    def one(pat):
        m = set(re.findall(pat, s))
        if len(m) != 1:
            sys.exit(f'{fname}: /{pat}/ khớp {m or "0 lần"} (mong 1)')
        return m.pop()
    names = f'{one(r"l=new ([\w$]+)\(e\),d=e\.getInfo\(\)")} as Transport,' \
            f'{one(r"h=new ([\w$]+)\({transport:l")} as ESPLoader,{one(r"await ([\w$]+)\(l,h\)")} as resetBoard'
    old = ' as EwtInstallDialog}'
    if s.count(old) != 1:
        sys.exit(f'{fname}: không thấy dòng export')
    p.write_text(s.replace(old, f' as EwtInstallDialog,{names}}}'), encoding='utf-8')
    print('OK', fname, names)

expose('install-dialog-ChRWE6GU.js')
