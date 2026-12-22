/* global AihdExtract, chrome */
// Giao diện trên Taobao/Tmall:
//  - Trang sản phẩm: nút "ai.hocde" ở cạnh phải → bảng xem trước (ảnh, giá, phân loại) → Gửi về ai.hocde (nháp) → tự dịch.
//  - Trang danh sách/tìm kiếm: rê chuột lên sản phẩm → nút "＋ Lấy về" (mở tab nền, lấy dữ liệu rồi tự đóng).
//  - Tab mở bởi "Lấy về" (#aihd-auto): tự lấy dữ liệu và gửi, không cần bấm.
(() => {
  if (window.top !== window || window.__aihdCs) return
  window.__aihdCs = true

  const send = (msg) => new Promise((resolve) => chrome.runtime.sendMessage(msg, (r) => resolve(r || { ok: false, error: chrome.runtime.lastError?.message || 'Extension không phản hồi' })))
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
  const thumb = (u, n = 160) => (/alicdn\.com/.test(u) && /\.(jpe?g|png)$/i.test(u) ? `${u}_${n}x${n}.jpg` : u)

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .fab{position:fixed;right:0;top:42%;z-index:2147483646;background:#0e7490;color:#fff;border:0;border-radius:10px 0 0 10px;padding:10px 8px;cursor:pointer;
    font:700 13px/1.1 system-ui;writing-mode:vertical-rl;box-shadow:0 4px 18px rgba(0,0,0,.25);letter-spacing:.5px}
  .fab:hover{background:#155e75}
  .fab .n{display:inline-block;margin-top:6px;background:#facc15;color:#111;border-radius:99px;padding:3px 2px;font-size:11px}
  .panel{position:fixed;right:12px;top:12px;bottom:12px;width:420px;max-width:calc(100vw - 24px);z-index:2147483647;background:#0f172a;color:#e2e8f0;
    border-radius:14px;box-shadow:0 12px 48px rgba(0,0,0,.45);display:flex;flex-direction:column;overflow:hidden;font-size:13px}
  header{display:flex;align-items:center;gap:8px;padding:12px 14px;border-bottom:1px solid #1e293b}
  header b{font-size:14px} header .sp{flex:1}
  button{font:600 13px system-ui;border-radius:8px;border:1px solid #334155;background:#1e293b;color:#e2e8f0;padding:7px 12px;cursor:pointer}
  button:hover{background:#273449} button:disabled{opacity:.5;cursor:default}
  button.pri{background:#22d3ee;border-color:#22d3ee;color:#04222b} button.pri:hover{background:#67e8f9}
  button.x{border:0;background:none;font-size:20px;line-height:1;padding:2px 6px}
  .body{flex:1;overflow:auto;padding:12px 14px;display:grid;gap:12px;align-content:start}
  .title{font-weight:600;line-height:1.4}
  .meta{display:flex;flex-wrap:wrap;gap:6px}
  .chip{background:#1e293b;border-radius:99px;padding:3px 10px;font-size:12px;color:#94a3b8}
  .chip.price{color:#fbbf24;font-weight:700}
  h4{margin:4px 0 0;font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:#94a3b8;display:flex;gap:8px;align-items:center}
  h4 a{color:#67e8f9;cursor:pointer;text-transform:none;letter-spacing:0;font-weight:500}
  .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
  .im{position:relative;border-radius:8px;overflow:hidden;border:2px solid transparent;cursor:pointer;background:#fff;aspect-ratio:1}
  .im img{width:100%;height:100%;object-fit:cover;display:block}
  .im.on{border-color:#22d3ee} .im:not(.on) img{opacity:.35}
  .im i{position:absolute;top:3px;right:3px;width:16px;height:16px;border-radius:4px;background:#0f172a;border:1px solid #64748b;font:700 11px/14px system-ui;text-align:center;color:#22d3ee;font-style:normal}
  .im.on i::after{content:"✓"}
  table{width:100%;border-collapse:collapse;font-size:12px} td{padding:3px 6px 3px 0;vertical-align:top;border-bottom:1px solid #1e293b} td:first-child{color:#94a3b8;white-space:nowrap}
  textarea{width:100%;background:#020617;color:#e2e8f0;border:1px solid #334155;border-radius:8px;padding:8px;font:13px system-ui;resize:vertical}
  footer{padding:12px 14px;border-top:1px solid #1e293b;display:grid;gap:8px}
  .st{font-size:12.5px;line-height:1.45;color:#94a3b8} .st.ok{color:#34d399} .st.err{color:#f87171}
  .st a{color:#67e8f9}
  .row{display:flex;gap:8px} .row button{flex:1}
  .muted{color:#64748b;font-size:12px}
  .grab{position:absolute;z-index:2147483646;background:#0e7490;color:#fff;border:0;border-radius:8px;padding:5px 9px;font:700 12px system-ui;cursor:pointer;box-shadow:0 2px 10px rgba(0,0,0,.3);pointer-events:auto}
  .grab:hover{background:#155e75}
  .toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;background:#0f172a;color:#e2e8f0;padding:10px 16px;border-radius:10px;box-shadow:0 8px 30px rgba(0,0,0,.4);font:13px system-ui;max-width:90vw}
  .toast.ok{border-left:4px solid #34d399} .toast.err{border-left:4px solid #f87171}
  .toast a{color:#67e8f9}`

  const host = document.createElement('div')
  host.id = 'aihd-tb-root'
  const root = host.attachShadow({ mode: 'closed' })
  root.innerHTML = `<style>${CSS}</style>`
  const mount = () => { if (!host.isConnected) document.documentElement.appendChild(host) }
  mount()

  function toast(html, kind = 'ok', ms = 6000) {
    const t = document.createElement('div')
    t.className = `toast ${kind}`
    t.innerHTML = html
    root.appendChild(t)
    setTimeout(() => t.remove(), ms)
  }

  /** Bắt đầu dịch rồi hỏi trạng thái mỗi 3 giây (tối đa 6 phút). onTick(giây đã chờ). */
  async function translateWait(id, onTick) {
    const t = await send({ type: 'translate', id })
    if (!t.ok) return t
    const start = Date.now()
    while (Date.now() - start < 6 * 60_000) {
      await new Promise((r) => setTimeout(r, 3000))
      onTick && onTick(Math.round((Date.now() - start) / 1000))
      const s = await send({ type: 'draftStatus', id })
      if (!s.ok) continue
      if (s.status === 'ready') return { ok: true, name: s.name }
      if (s.status === 'error') return { ok: false, error: s.error || 'Dịch lỗi' }
    }
    return { ok: false, error: 'Chờ quá lâu — xem kết quả ở trang duyệt sau ít phút' }
  }

  /** Đợi dữ liệu trang (ảnh + tên) có đủ, tối đa `ms`. */
  async function waitData(ms) {
    const end = Date.now() + ms
    let d = null
    while (Date.now() < end) {
      d = await AihdExtract.collect()
      if (d && d.title && d.images.length && (d.props.length || d.source === 'json' || Date.now() > end - ms / 2)) return d
      await new Promise((r) => setTimeout(r, 700))
    }
    return d
  }

  /** Cuộn xuống phần mô tả để Taobao tải ảnh mô tả (lazy), rồi quay lại chỗ cũ. */
  async function loadDesc() {
    const y = scrollY
    for (let i = 1; i <= 6; i++) { scrollTo(0, (document.body.scrollHeight * i) / 6); await new Promise((r) => setTimeout(r, 350)) }
    scrollTo(0, y)
    await new Promise((r) => setTimeout(r, 500))
  }

  // ================= Trang sản phẩm =================
  if (AihdExtract.isDetail()) {
    const auto = location.hash.includes('aihd-auto')
    if (auto) runAuto()
    else initPanel()
  } else {
    initGrab()
  }

  async function runAuto() {
    let d = await waitData(20000)
    if (d && d.title && d.images.length) { await loadDesc(); d = (await AihdExtract.collect()) || d }
    const ok = !!(d && d.title && d.images.length)
    send({ type: 'autoResult', ok, raw: ok ? d : null, error: ok ? '' : 'Không đọc được sản phẩm (có thể Taobao bắt đăng nhập/xác minh).' })
  }

  function initPanel() {
    const fab = document.createElement('button')
    fab.className = 'fab'
    fab.title = 'Lấy sản phẩm này về ai.hocde (tạo nháp)'
    fab.textContent = 'ai.hocde'
    root.appendChild(fab)
    let panel = null
    fab.addEventListener('click', () => { if (panel) { panel.remove(); panel = null } else open() })

    async function open() {
      panel = document.createElement('div')
      panel.className = 'panel'
      panel.innerHTML = `<header><b>Lấy về ai.hocde</b><span class="sp"></span><button class="x" title="Đóng">×</button></header>
        <div class="body"><div class="st">Đang đọc dữ liệu sản phẩm…</div></div>`
      root.appendChild(panel)
      panel.querySelector('.x').onclick = () => { panel.remove(); panel = null }
      const d = await waitData(8000)
      if (!panel) return
      if (!d || !d.title) { panel.querySelector('.body').innerHTML = `<div class="st err">Không đọc được sản phẩm. Đợi trang tải xong (hoặc đăng nhập Taobao) rồi bấm lại.</div>`; return }
      render(d)
    }

    function render(d) {
      const imgs = d.images.map((u, i) => ({ url: u, on: i < 9 }))
      const desc = d.desc_images.map((u) => ({ url: u, on: false }))
      const prices = d.skus.map((s) => s.price).filter((x) => x > 0)
      const pr = prices.length ? `¥${Math.min(...prices)}${Math.max(...prices) > Math.min(...prices) ? ` – ¥${Math.max(...prices)}` : ''}` : d.price_cny ? `¥${d.price_cny}` : 'chưa rõ giá'
      const body = panel.querySelector('.body')
      body.innerHTML = `
        <div class="title">${esc(d.title)}</div>
        <div class="meta"><span class="chip price">${esc(pr)}</span>${d.shop ? `<span class="chip">${esc(d.shop)}</span>` : ''}
          <span class="chip">${d.props.length ? `${d.skus.length || d.props.reduce((n, p) => n * p.values.length, 1)} phân loại` : 'không phân loại'}</span>
          <span class="chip">${d.attrs.length} thông số</span>${d.source === 'dom' ? '<span class="chip" title="Không bắt được dữ liệu gốc; giá từng phân loại có thể thiếu">đọc từ giao diện</span>' : ''}</div>
        <h4>Ảnh sản phẩm <a data-all="m">chọn/bỏ hết</a></h4><div class="grid" data-g="m"></div>
        ${desc.length ? `<h4>Ảnh mô tả (${desc.length}) <a data-all="d">chọn/bỏ hết</a></h4><div class="grid" data-g="d"></div>` : '<div class="muted">Chưa thấy ảnh mô tả — cuộn xuống phần “宝贝详情” rồi mở lại nếu cần.</div>'}
        ${d.props.length ? `<h4>Phân loại</h4><table>${d.props.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.values.map((v) => esc(v.name)).join(' · ')}</td></tr>`).join('')}</table>` : ''}
        ${d.attrs.length ? `<h4>Thông số</h4><table>${d.attrs.slice(0, 12).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>${d.attrs.length > 12 ? `<div class="muted">… và ${d.attrs.length - 12} dòng nữa</div>` : ''}` : ''}
        <h4>Ghi chú cho người duyệt / cho AI</h4><textarea rows="2" placeholder="VD: lấy bản 16MB, dùng cho kit đồng hồ…"></textarea>`
      const grid = (key, list) => {
        const g = body.querySelector(`[data-g="${key}"]`)
        if (!g) return
        g.innerHTML = list.map((x, i) => `<div class="im${x.on ? ' on' : ''}" data-i="${i}"><img src="${esc(thumb(x.url))}" referrerpolicy="no-referrer" loading="lazy"><i></i></div>`).join('')
        g.onclick = (e) => { const el = e.target.closest('.im'); if (!el) return; const x = list[+el.dataset.i]; x.on = !x.on; el.classList.toggle('on', x.on) }
        const all = body.querySelector(`[data-all="${key}"]`)
        if (all) all.onclick = () => { const v = !list.every((x) => x.on); list.forEach((x) => (x.on = v)); grid(key, list) }
      }
      grid('m', imgs); grid('d', desc)
      let foot = panel.querySelector('footer')
      if (!foot) { foot = document.createElement('footer'); panel.appendChild(foot) }
      foot.innerHTML = `<div class="st"></div><div class="row"><button class="pri" data-go>Gửi về ai.hocde (nháp)</button></div>`
      const st = foot.querySelector('.st')
      const go = foot.querySelector('[data-go]')
      const status = (html, kind = '') => { st.className = `st ${kind}`; st.innerHTML = html }

      const submit = async (force) => {
        const raw = { ...d, images: imgs.filter((x) => x.on).map((x) => x.url), desc_images: desc.map((x) => x.url), note: body.querySelector('textarea').value }
        // Ảnh mô tả được chọn → đưa vào danh sách ảnh (sau ảnh chính); còn lại vẫn gửi để chọn thêm ở trang duyệt.
        const pickedDesc = desc.filter((x) => x.on).map((x) => x.url)
        raw.images = [...raw.images, ...pickedDesc]
        raw.desc_images = raw.desc_images.filter((u) => !pickedDesc.includes(u))
        if (!raw.images.length) { status('Chọn ít nhất 1 ảnh.', 'err'); return }
        go.disabled = true
        status('Đang gửi…')
        const r = await send({ type: 'submit', raw, force })
        if (!r.ok) { go.disabled = false; status(esc(r.error), 'err'); return }
        if (r.existed) {
          go.disabled = false
          status(`Sản phẩm này đã có nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a> đang chờ duyệt.`, 'err')
          go.textContent = 'Gửi lại (ghi đè nháp cũ)'
          go.onclick = () => submit(true)
          return
        }
        const wait = (sec) => status(`Đã tạo nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a>. AI đang dịch sang tiếng Việt… ${sec ? `${sec}s` : ''}<br><span class="muted">Model miễn phí có thể mất 1–3 phút. Có thể đóng bảng này, nháp vẫn được dịch.</span>`)
        wait(0)
        const t = await translateWait(r.id, wait)
        status(t.ok
          ? `✓ Đã tạo nháp #${r.id} và dịch xong: <b>${esc(t.name)}</b><br><a href="${esc(r.link)}" target="_blank">Mở để sửa & duyệt →</a>`
          : `Đã tạo nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a> nhưng dịch lỗi: ${esc(t.error)}. Bấm “Dịch lại” ở trang duyệt.`, t.ok ? 'ok' : 'err')
        go.textContent = 'Đã gửi'
      }
      go.onclick = () => submit(false)
    }
  }

  // ================= Trang danh sách / tìm kiếm =================
  function initGrab() {
    const ITEM = /(?:item\.taobao\.com\/item\.htm|detail\.tmall\.(?:com|hk)\/item\.htm|item\.htm)[^#]*[?&]id=(\d{6,})/
    const btn = document.createElement('button')
    btn.className = 'grab'
    btn.textContent = '＋ Lấy về'
    btn.style.display = 'none'
    const layer = document.createElement('div')
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0'
    layer.appendChild(btn)
    root.appendChild(layer)
    let cur = null
    let hideT = 0
    const done = new Set()

    document.addEventListener('mouseover', (e) => {
      const a = e.target.closest && e.target.closest('a[href]')
      if (!a) return
      const m = a.href.match(ITEM)
      if (!m) return
      const card = a.querySelector('img') ? a : a.closest('[class*="item"], [class*="Card"], [class*="card"], li') || a
      const r = card.getBoundingClientRect()
      if (r.width < 80 || r.height < 80) return
      cur = { id: m[1], url: a.href }
      clearTimeout(hideT)
      btn.textContent = done.has(m[1]) ? '✓ Đã gửi' : '＋ Lấy về'
      btn.style.left = `${r.left + scrollX + 8}px`
      btn.style.top = `${r.top + scrollY + 8}px`
      btn.style.display = 'block'
    }, true)
    document.addEventListener('mouseout', (e) => {
      if (e.relatedTarget && (e.relatedTarget === host || host.contains(e.relatedTarget))) return
      hideT = setTimeout(() => (btn.style.display = 'none'), 400)
    }, true)
    btn.addEventListener('mouseenter', () => clearTimeout(hideT))
    btn.addEventListener('click', async (e) => {
      e.preventDefault(); e.stopPropagation()
      if (!cur) return
      const it = cur
      btn.textContent = '… đang lấy'
      toast('Đang mở sản phẩm ở tab nền để lấy dữ liệu…', 'ok', 3000)
      const r = await send({ type: 'grab', url: it.url })
      if (r.ok) {
        done.add(it.id)
        if (r.existed) toast(`Sản phẩm đã có nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a>.`, 'ok', 9000)
        else if (r.translateError) toast(`Đã tạo nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a> (dịch lỗi: ${esc(r.translateError)})`, 'err', 9000)
        else {
          toast(`✓ Đã tạo nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a>, AI đang dịch nền…`, 'ok', 6000)
          const s0 = Date.now()
          ;(async () => {
            while (Date.now() - s0 < 6 * 60_000) {
              await new Promise((x) => setTimeout(x, 4000))
              const s = await send({ type: 'draftStatus', id: r.id })
              if (s.ok && s.status === 'ready') { toast(`✓ Nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a> đã dịch: ${esc(s.name)}`, 'ok', 9000); return }
              if (s.ok && s.status === 'error') { toast(`Nháp <a href="${esc(r.link)}" target="_blank">#${r.id}</a> dịch lỗi: ${esc(s.error)}`, 'err', 9000); return }
            }
          })()
        }
      } else toast(esc(r.error), 'err', 9000)
      if (cur === it) btn.textContent = r.ok ? '✓ Đã gửi' : '＋ Lấy về'
    })
  }
})()
