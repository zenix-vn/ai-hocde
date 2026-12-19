'use client'

import { Icon } from './Icon'

/** Đổi giao diện sáng / tối. Lựa chọn lưu ở localStorage; chưa chọn thì theo hệ điều hành (script trong layout gốc đặt data-theme trước khi vẽ). */
export default function ThemeToggle() {
  function toggle() {
    const root = document.documentElement
    const next = root.dataset.theme === 'light' ? 'dark' : 'light'
    root.dataset.theme = next
    try { localStorage.setItem('aihd-theme', next) } catch { /* trình duyệt chặn lưu → chỉ đổi phiên này */ }
  }
  return (
    <button type="button" className="icon-btn" onClick={toggle} aria-label="Đổi giao diện sáng / tối" title="Đổi giao diện sáng / tối">
      <Icon name="sun" className="theme-ico-sun" />
      <Icon name="moon" className="theme-ico-moon" />
    </button>
  )
}
