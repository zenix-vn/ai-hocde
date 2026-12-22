// Service worker: nói chuyện với ai.hocde (có mã kết nối), mở tab nền cho nút "＋ Lấy về".
const DEFAULT_SERVER = 'https://ai.hocde.vn'

async function conf() {
  const c = await chrome.storage.local.get({ server: DEFAULT_SERVER, token: '' })
  return { server: c.server.replace(/\/+$/, ''), token: c.token }
}

async function api(path, init = {}) {
  const { server, token } = await conf()
  if (!token) throw new Error('Chưa kết nối: mở ' + server + '/admin/taobao và bấm “Kết nối extension”.')
  let r
  try {
    r = await fetch(server + path, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token, ...(init.headers || {}) },
      credentials: 'omit',
    })
  } catch {
    throw new Error('Không kết nối được ' + server)
  }
  const j = await r.json().catch(() => null)
  if (r.status === 401) throw new Error('Mã kết nối không đúng hoặc đã đổi — kết nối lại ở trang ' + server + '/admin/taobao.')
  if (!r.ok) throw new Error((j && j.error) || 'Lỗi máy chủ ' + r.status)
  return { j, server }
}

async function remember(item) {
  const { recent = [] } = await chrome.storage.local.get('recent')
  const next = [item, ...recent.filter((x) => x.id !== item.id)].slice(0, 15)
  await chrome.storage.local.set({ recent: next })
}

async function submit(raw, force) {
  const { j, server } = await api('/api/taobao/drafts', { method: 'POST', body: JSON.stringify({ ...raw, force: !!force }) })
  const link = server + '/admin/taobao/' + j.id
  await remember({ id: j.id, title: raw.title, image: raw.images[0] || '', link, at: Date.now() })
  return { ok: true, id: j.id, existed: j.existed, link }
}

// Dịch chạy nền ở server (model chậm có thể mất vài phút): POST chỉ nhận việc, rồi hỏi trạng thái.
async function translateStart(id) {
  await api('/api/taobao/drafts/' + id + '/translate', { method: 'POST' })
  return { ok: true }
}

async function draftStatus(id) {
  const { j, server } = await api('/api/taobao/drafts/' + id)
  if (j.status !== 'translating') {
    const { recent = [] } = await chrome.storage.local.get('recent')
    const old = recent.find((x) => x.id === id)
    if (old && j.status === 'ready') await remember({ ...old, title: j.name, link: server + '/admin/taobao/' + id, done: true })
  }
  return { ok: true, status: j.status, name: j.name, error: j.error }
}

// ---- "＋ Lấy về" ở trang danh sách: mở tab nền, content script trong tab đó gửi autoResult ----
const pending = new Map() // tabId → resolve

function grab(url) {
  return new Promise((resolve) => {
    const u = url.split('#')[0] + '#aihd-auto'
    chrome.tabs.create({ url: u, active: false }, (tab) => {
      const timer = setTimeout(() => {
        if (!pending.has(tab.id)) return
        pending.delete(tab.id)
        resolve({ ok: false, error: 'Quá thời gian chờ — tab sản phẩm vẫn mở để bạn xem (có thể Taobao bắt đăng nhập/xác minh).' })
      }, 45000)
      pending.set(tab.id, (res) => { clearTimeout(timer); resolve(res) })
    })
  })
}

chrome.tabs.onRemoved.addListener((tabId) => {
  const r = pending.get(tabId)
  if (r) { pending.delete(tabId); r({ ok: false, error: 'Tab sản phẩm đã bị đóng.' }) }
})

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  const run = async () => {
    switch (msg.type) {
      case 'submit': return submit(msg.raw, msg.force)
      case 'translate': return translateStart(msg.id)
      case 'draftStatus': return draftStatus(msg.id)
      case 'grab': {
        const res = await grab(msg.url)
        if (!res.ok) return res
        const s = await submit(res.raw, false)
        if (s.existed) return s
        try { await translateStart(s.id); return { ...s, translating: true } } catch (e) { return { ...s, translateError: e.message } }
      }
      case 'autoResult': {
        const tabId = sender.tab && sender.tab.id
        const r = pending.get(tabId)
        if (!r) return { ok: true }
        pending.delete(tabId)
        r({ ok: msg.ok, raw: msg.raw, error: msg.error })
        if (msg.ok) chrome.tabs.remove(tabId).catch(() => {})
        return { ok: true }
      }
      case 'connect': {
        // Từ connect.js trên trang quản trị: chỉ nhận nếu trang đúng là máy chủ được phép.
        const origin = new URL(sender.url).origin
        if (!/^(https:\/\/ai\.hocde\.vn|http:\/\/localhost:3000)$/.test(origin)) return { ok: false, error: 'Nguồn không được phép.' }
        await chrome.storage.local.set({ server: origin, token: String(msg.token || '') })
        const { j } = await api('/api/taobao/ping')
        return { ok: true, ...j }
      }
      case 'status': {
        const c = await conf()
        try { const { j } = await api('/api/taobao/ping'); return { ok: true, server: c.server, ...j } } catch (e) { return { ok: false, server: c.server, error: e.message } }
      }
      default: return { ok: false, error: 'Lệnh không hỗ trợ' }
    }
  }
  run().then(reply, (e) => reply({ ok: false, error: e.message }))
  return true
})
