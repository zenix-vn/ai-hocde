/* global chrome */
const $ = (s) => document.querySelector(s)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))

chrome.runtime.sendMessage({ type: 'status' }, (r) => {
  const server = (r && r.server) || 'https://ai.hocde.vn'
  $('#admin').href = server + '/admin/taobao'
  $('#st').innerHTML = r && r.ok
    ? `<span class="ok">● Đã kết nối</span> ${esc(r.site)} · ${r.waiting} nháp chờ duyệt · tỷ giá ${Number(r.rate).toLocaleString('vi-VN')} đ/¥`
    : `<span class="err">● Chưa kết nối</span> — ${esc(r ? r.error : '')}`
})

chrome.storage.local.get({ recent: [] }, ({ recent }) => {
  if (!recent.length) return
  $('#recent').innerHTML = recent.map((x) => `<li><a href="${esc(x.link)}" target="_blank"><img src="${esc(x.image)}" referrerpolicy="no-referrer" alt=""><span>#${x.id} · ${esc(x.title)}</span></a></li>`).join('')
})
