/* global chrome */
const $ = (s) => document.querySelector(s)
chrome.storage.local.get({ server: 'https://ai.hocde.vn', token: '' }, (c) => { $('#server').value = c.server; $('#token').value = c.token })
$('#save').onclick = () => {
  chrome.storage.local.set({ server: $('#server').value, token: $('#token').value.trim() }, () => {
    $('#st').textContent = 'Đang kiểm tra…'
    chrome.runtime.sendMessage({ type: 'status' }, (r) => {
      $('#st').innerHTML = r && r.ok ? `<span class="ok">✓ Kết nối được ${r.site}</span> · ${r.waiting} nháp chờ duyệt` : `<span class="err">✗ ${r ? r.error : 'Lỗi'}</span>`
    })
  })
}
