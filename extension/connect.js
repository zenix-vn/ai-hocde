/* global chrome */
// Trên trang quản trị ai.hocde: báo cho trang biết extension đã cài, nhận mã kết nối khi admin bấm "Kết nối extension".
(() => {
  const say = (data) => window.postMessage({ source: 'aihd-ext', ...data }, location.origin)
  const hello = () => chrome.storage.local.get({ server: '', token: '' }, (c) => say({ type: 'hello', connected: !!c.token && c.server === location.origin }))
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== location.origin || !e.data || e.data.source !== 'aihd-admin') return
    if (e.data.type === 'ping') hello()
    if (e.data.type === 'connect' && e.data.token) {
      chrome.runtime.sendMessage({ type: 'connect', token: e.data.token }, (r) => {
        if (r && r.ok) say({ type: 'connected' })
        else say({ type: 'error', error: (r && r.error) || 'Kết nối thất bại' })
      })
    }
  })
  hello()
})()
