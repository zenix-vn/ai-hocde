// Chạy trong "MAIN world" của trang Taobao từ document_start: nghe lén phản hồi API chi tiết sản phẩm (mtop)
// để lấy dữ liệu gốc (ảnh, SKU, giá từng phân loại, thông số) — ổn định hơn đọc DOM vốn hay đổi class.
// Không gửi gì ra ngoài: chỉ giữ trong trang và trả cho content script (extract.js) khi được hỏi qua postMessage.
(() => {
  if (window.__aihdTb) return
  const store = (window.__aihdTb = { mtop: [], desc: [] })
  const WANT = /mtop\.taobao\.(pcdetail\.data\.get|detail\.getdesc|detail\.getpcdesc|detail\.data\.get|wdetail)|getdesc|descV?\d*\.htm|itemcdn\.tmall\.com\/desc/i

  function keep(url, text) {
    if (!text || typeof text !== 'string') return
    let t = text.trim()
    const m = t.match(/^[\w$.]+\s*\(([\s\S]*)\)\s*;?\s*$/) // JSONP: mtopjsonp3({...})
    if (m) t = m[1]
    try { store.mtop.push(JSON.parse(t)) } catch { if (/<img/i.test(text)) store.desc.push(text) }
    if (store.mtop.length > 30) store.mtop.shift()
  }

  const of = window.fetch
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || ''
    const p = of.apply(this, arguments)
    if (WANT.test(url)) p.then((r) => r.clone().text()).then((t) => keep(url, t)).catch(() => {})
    return p
  }

  const xo = XMLHttpRequest.prototype.open
  const xs = XMLHttpRequest.prototype.send
  XMLHttpRequest.prototype.open = function (m, u) { this.__aihdUrl = String(u || ''); return xo.apply(this, arguments) }
  XMLHttpRequest.prototype.send = function () {
    if (WANT.test(this.__aihdUrl || '')) {
      this.addEventListener('load', () => {
        try { keep(this.__aihdUrl, this.responseType === '' || this.responseType === 'text' ? this.responseText : JSON.stringify(this.response)) } catch {}
      })
    }
    return xs.apply(this, arguments)
  }

  // JSONP: bọc hàm callback (đã được tạo trước khi thẻ <script> được chèn vào trang).
  new MutationObserver((muts) => {
    for (const mu of muts) for (const n of mu.addedNodes) {
      if (n.tagName !== 'SCRIPT' || !n.src || !WANT.test(n.src)) continue
      let cb = ''
      try { cb = new URL(n.src, location.href).searchParams.get('callback') || '' } catch {}
      const orig = cb && window[cb]
      if (typeof orig !== 'function' || orig.__aihd) continue
      const wrap = function (d) { try { store.mtop.push(JSON.parse(JSON.stringify(d))) } catch {} return orig.apply(this, arguments) }
      wrap.__aihd = true
      window[cb] = wrap
    }
  }).observe(document, { childList: true, subtree: true })

  const GLOBALS = ['__ICE_APP_CONTEXT__', '__INITIAL_DATA__', '__INIT_DATA', '__INITIAL_STATE__', 'g_config']
  window.addEventListener('message', (e) => {
    if (e.source !== window || !e.data || e.data.source !== 'aihd-cs' || e.data.type !== 'get') return
    const globals = {}
    for (const k of GLOBALS) { try { if (window[k]) globals[k] = JSON.parse(JSON.stringify(window[k])) } catch {} }
    window.postMessage({ source: 'aihd-tb', type: 'data', nonce: e.data.nonce, payload: { mtop: store.mtop, desc: store.desc, globals } }, location.origin)
  })
})()
