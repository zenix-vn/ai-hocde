// Đọc dữ liệu sản phẩm Taobao/Tmall → định dạng TbRaw mà ai.hocde nhận (xem web/lib/taobao.ts).
// Ưu tiên dữ liệu JSON gốc (bắt được bởi inject.js hoặc nằm trong biến toàn cục của trang), thiếu thì đọc DOM.
/* exported AihdExtract */
var AihdExtract = (() => {
  const isDetail = () =>
    /^(item\.taobao\.com|detail\.tmall\.com|detail\.tmall\.hk|chaoshi\.detail\.tmall\.com|detail\.liangxinyao\.com)$/.test(location.hostname) ||
    /\/item\.htm/.test(location.pathname)

  const itemId = () => new URLSearchParams(location.search).get('id') || ''

  /** Chuẩn hoá URL ảnh alicdn: https, bỏ hậu tố thu nhỏ (_400x400.jpg, _q90.jpg_.webp…) để lấy ảnh gốc. */
  function img(u) {
    if (!u || typeof u !== 'string') return ''
    u = u.trim()
    if (u.startsWith('//')) u = 'https:' + u
    if (u.startsWith('http://')) u = 'https://' + u.slice(7)
    if (!/^https:\/\//.test(u) || /\.gif($|_)|spaceball|s\.gif|blank\.|1x1/.test(u)) return ''
    const m = u.match(/^(.*?\.(?:jpe?g|png|webp))(?:_[^/]*)?$/i)
    return m ? m[1] : u
  }

  const uniq = (a) => [...new Set(a.filter(Boolean))]
  const num = (s) => { const m = String(s ?? '').replace(/,/g, '').match(/\d+(?:\.\d+)?/); return m ? Number(m[0]) : 0 }
  const text = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '')

  /** Hỏi inject.js (MAIN world) dữ liệu đã bắt được. */
  function pageData() {
    return new Promise((resolve) => {
      const nonce = Math.random().toString(36).slice(2)
      const on = (e) => {
        if (e.source !== window || !e.data || e.data.source !== 'aihd-tb' || e.data.nonce !== nonce) return
        window.removeEventListener('message', on)
        resolve(e.data.payload)
      }
      window.addEventListener('message', on)
      window.postMessage({ source: 'aihd-cs', type: 'get', nonce }, location.origin)
      setTimeout(() => { window.removeEventListener('message', on); resolve({ mtop: [], desc: [], globals: {} }) }, 1500)
    })
  }

  /** Tìm object "chi tiết sản phẩm" kiểu pcdetail: có item + skuBase/skuCore. */
  function findDetail(root) {
    const seen = new Set()
    let best = null
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || seen.has(o) || depth > 9) return
      seen.add(o)
      if (o.item && typeof o.item === 'object' && (o.item.title || o.item.images) && (o.skuBase || o.skuCore || o.seller)) {
        if (!best || (o.skuBase && !best.skuBase)) best = o
      }
      for (const k in o) walk(o[k], depth + 1)
    }
    walk(root, 0)
    return best
  }

  /** Gom cặp [nhãn, giá trị] trong JSON: {title, text:[...]}, {name, value}, {"品牌": "xx"} trong groupProps… */
  function attrsFromJson(res) {
    const out = []
    const seen = new Set()
    const add = (k, v) => {
      k = String(k ?? '').trim(); v = Array.isArray(v) ? v.join(' ') : String(v ?? '').trim()
      if (!k || !v || k.length > 40 || v.length > 300 || seen.has(k)) return
      if (/保障|运费|服务|发货|配送|付款|退货|快递|承诺|运险|花呗/.test(k)) return
      seen.add(k); out.push([k, v])
    }
    const walk = (o, depth, inProps) => {
      if (!o || typeof o !== 'object' || depth > 8) return
      if (Array.isArray(o)) { for (const x of o) walk(x, depth + 1, inProps); return }
      if (inProps && typeof o.title === 'string' && (Array.isArray(o.text) || typeof o.text === 'string')) add(o.title, o.text)
      else if (inProps && typeof o.name === 'string' && typeof o.value === 'string') add(o.name, o.value)
      else if (inProps) {
        const ks = Object.keys(o)
        if (ks.length === 1 && typeof o[ks[0]] === 'string') add(ks[0], o[ks[0]])
      }
      for (const k in o) walk(o[k], depth + 1, inProps || /prop|param|attr|extensionInfo|infos/i.test(k))
    }
    walk(res.props || res.componentsVO || res, 0, !!res.props)
    if (!out.length && res.componentsVO) walk(res, 0, false)
    return out
  }

  function fromJson(res) {
    const it = res.item || {}
    const props = ((res.skuBase && res.skuBase.props) || []).map((p) => ({
      pid: String(p.pid),
      name: p.name,
      values: (p.values || []).map((v) => ({ vid: String(v.vid), name: v.name, image: img(v.image) })),
    }))
    const info = (res.skuCore && res.skuCore.sku2info) || {}
    const priceOf = (x) => num((x && ((x.subPrice && x.subPrice.priceText) || (x.price && (x.price.priceText || x.price.priceMoney / 100)))) || 0)
    const skus = []
    for (const s of (res.skuBase && res.skuBase.skus) || []) {
      const ids = String(s.propPath || '').split(';').map((kv) => kv.split(':'))
      const vals = props.map((p) => { const hit = ids.find(([pid]) => pid === p.pid); return hit ? (p.values.find((v) => v.vid === hit[1]) || {}).name || '' : '' })
      const x = info[s.skuId] || {}
      skus.push({ vals, price: priceOf(x), stock: x.quantity != null ? num(x.quantity) : -1 })
    }
    return {
      title: it.title || '',
      item_id: String(it.itemId || ''),
      shop: (res.seller && (res.seller.shopName || res.seller.sellerNick)) || '',
      price_cny: priceOf(info['0']) || num(res.price && res.price.price && res.price.price.priceText),
      images: uniq((it.images || []).map(img)),
      attrs: attrsFromJson(res),
      props: props.map((p) => ({ name: p.name, values: p.values.map((v) => ({ name: v.name, image: v.image })) })),
      skus,
    }
  }

  // ---- Dự phòng: đọc DOM (class của Taobao bị băm nên dùng [class*=…]) ----
  function fromDom() {
    const q = (s) => document.querySelector(s)
    const qa = (s) => [...document.querySelectorAll(s)]
    const title = text(q('[class*="mainTitle"]') || q('[class*="ItemHeader"] h1') || q('.tb-main-title') || q('.tb-detail-hd h1') || q('h1')) ||
      document.title.replace(/[-–]\s*(淘宝网|天猫.*|tmall.*)$/i, '').trim()
    const imgs = uniq(qa('[class*="thumbnail"] img, [class*="Thumbnail"] img, [class*="PicGallery"] img, [class*="mainPic"] img, #J_UlThumb img, .tb-thumb img')
      .map((e) => img(e.getAttribute('src') || e.getAttribute('data-src') || '')))
    const price = num(text(q('[class*="highlightPrice"] [class*="priceText"]') || q('[class*="priceText"]') || q('.tb-rmb-num') || q('.tm-promo-price .tm-price') || q('.tm-price')))
    const attrs = []
    for (const el of qa('[class*="generalParamsInfoItem"], [class*="paramsInfoItem"], [class*="InfoItem--"]')) {
      const k = text(el.querySelector('[class*="Title"]')), v = text(el.querySelector('[class*="SubTitle"], [class*="Value"]'))
      if (k && v && k !== v) attrs.push([k, v])
    }
    if (!attrs.length) for (const li of qa('#J_AttrUL li, .attributes-list li, #attributes li')) {
      const m = text(li).match(/^([^:：]{1,30})[:：]\s*(.+)$/)
      if (m) attrs.push([m[1].trim(), m[2].trim()])
    }
    const props = []
    for (const box of qa('[class*="skuItem"]')) {
      const name = text(box.querySelector('[class*="ItemLabel"], [class*="labelText"], [class*="skuCate"]')).replace(/[:：]$/, '')
      const vals = []
      for (const v of box.querySelectorAll('[class*="valueItem"]')) {
        const n = text(v.querySelector('[class*="valueItemText"]') || v) || (v.querySelector('img') && v.querySelector('img').alt) || ''
        const im = v.querySelector('img')
        if (n) vals.push({ name: n, image: im ? img(im.getAttribute('src') || '') : '' })
      }
      if (name && vals.length) props.push({ name, values: vals })
    }
    return { title, item_id: itemId(), shop: text(q('[class*="shopName"]') || q('.tb-shop-name') || q('.slogo-shopname')), price_cny: price, images: imgs, attrs, props, skus: [] }
  }

  function descImages(captured) {
    const fromDom = [...document.querySelectorAll('#description img, .desc-root img, [class*="descV8"] img, [class*="desc-root"] img, #J_DivItemDesc img, .ke-post img, [class*="descContent"] img')]
      .map((e) => img(e.getAttribute('data-src') || e.getAttribute('data-ks-lazyload') || e.getAttribute('data-lazyload') || e.getAttribute('src') || ''))
    const fromText = []
    const scan = (s) => { for (const m of String(s).matchAll(/(?:https?:)?\/\/(?:img|gw|gd\d)\.alicdn\.com\/[^"'\s)<>\\]+?\.(?:jpe?g|png)/gi)) fromText.push(img(m[0])) }
    for (const s of captured.desc || []) scan(s)
    for (const o of captured.mtop || []) {
      const s = JSON.stringify(o)
      if (/getdesc|pcDescContent|descContent|wdescContent/i.test(s.slice(0, 4000)) || /mtop\.taobao\.detail\.getdesc/.test(s)) scan(s)
    }
    return uniq([...fromDom, ...fromText])
  }

  /** Thu thập toàn bộ; trả null nếu không phải trang sản phẩm. */
  async function collect() {
    if (!isDetail()) return null
    const cap = await pageData()
    let res = null
    for (const o of [...(cap.mtop || [])].reverse()) { res = findDetail(o); if (res) break }
    if (!res) res = findDetail(cap.globals || {})
    const j = res ? fromJson(res) : null
    const dom = fromDom()
    const pick = (a, b) => (a && (!Array.isArray(a) || a.length) ? a : b)
    const main = j ? { ...dom, ...Object.fromEntries(Object.entries(j).filter(([, v]) => v && (!Array.isArray(v) || v.length))) } : dom
    main.images = uniq([...pick(j && j.images, []), ...dom.images])
    main.attrs = pick(j && j.attrs, dom.attrs)
    const desc = descImages(cap).filter((u) => !main.images.includes(u))
    return {
      url: `https://${location.hostname}${location.pathname}?id=${main.item_id || itemId()}`,
      platform: /tmall/.test(location.hostname) ? 'tmall' : 'taobao',
      item_id: main.item_id || itemId(),
      shop: main.shop || '',
      title: main.title || '',
      price_cny: main.price_cny || 0,
      images: main.images,
      desc_images: desc,
      attrs: main.attrs || [],
      props: main.props || [],
      skus: main.skus || [],
      source: j ? 'json' : 'dom',
    }
  }

  return { isDetail, collect, img }
})()
