// Mock Go API cho thử giao diện: dữ liệu thật (fx/*.json) + sản phẩm phần cứng mẫu.
import http from 'node:http'
import fs from 'node:fs'
const fx = (n) => JSON.parse(fs.readFileSync(new URL(`./mock-fx/${n}.json`, import.meta.url)))
const site = fx('site'), home = fx('home'), catalog = fx('catalog')
const cats = fx('shop_categories').categories
cats.push(
  { id: 5, slug: 'in-3d', name: 'Vỏ & phụ kiện in 3D', icon: '📦', summary: '', position: 4, visible: 1 },
  { id: 6, slug: 'san-pham-hoan-thien', name: 'Sản phẩm hoàn thiện', icon: '✨', summary: '', position: 5, visible: 1 },
)
const base = { image: '', gallery: '', body: '', sku: '', compare_price: 0, stock: 20, track_stock: 1, featured: 0, firmware_id: null, board_id: null, specs: '', in_stock: 1 }
const fake = [
  { id: 101, slug: 'kit-dong-ho-de-ban', name: 'Bộ kit đồng hồ để bàn (mạch + màn + vỏ)', category_id: 1, board_id: 1, price: 290000, compare_price: 340000, icon: '⏰', summary: 'Đủ linh kiện, nạp sẵn Zenix Desk Clock — cắm điện là chạy.', featured: 1 },
  { id: 102, slug: 'mach-esp32-c3-st7789v', name: 'Mạch ESP32-C3 + màn 2.4" ST7789V (đã hàn)', category_id: 2, board_id: 1, price: 165000, icon: '📟', summary: 'Luat Core-ESP32 hàn sẵn màn 2.4 inch.' },
  { id: 103, slug: 'vo-in-3d-dong-ho', name: 'Vỏ in 3D đồng hồ để bàn', category_id: 5, price: 60000, icon: '📦', summary: 'PLA nhám, vừa mạch ESP32-C3 + màn 2.4".', specs: 'Chất liệu | PLA\n# Liên quan: zenix-desk-clock' },
  { id: 104, slug: 'gia-do-hud-taplo', name: 'Giá đỡ HUD taplo in 3D', category_id: 5, price: 45000, icon: '🧭', summary: 'Đặt màn HUD lên taplo, góc nghiêng 25°.', specs: '# Liên quan: waze-hud-c3, nav35' },
  { id: 105, slug: 'man-35-st7796', name: 'Màn hình 3.5" cảm ứng ST7796', category_id: 3, price: 210000, icon: '🖥', summary: 'Màn thay thế cho ESP32-2432S035.', specs: '# Liên quan: esp32-2432s035' },
  { id: 106, slug: 'mach-esp32-2432s035', name: 'Mạch ESP32-2432S035 màn 3.5" cảm ứng', category_id: 2, board_id: 5, price: 350000, icon: '🖥', summary: 'Chạy Zin100 và Nav35.', featured: 1 },
  { id: 107, slug: 'vong-led-ws2812-24', name: 'Vòng LED WS2812 24 bóng', category_id: 3, price: 35000, icon: '💡', summary: 'Vòng RGB 24 bóng.', specs: '# Liên quan: esp32-c3-led-ws2812' },
  { id: 108, slug: 'den-led-cam-xuc', name: 'Đèn LED cảm xúc (hoàn thiện)', category_id: 6, board_id: 6, price: 490000, icon: '✨', summary: 'Đèn hoàn thiện, điều khiển qua điện thoại.', stock: 0 },
  { id: 109, slug: 'cap-usb-c-data', name: 'Cáp USB-C truyền dữ liệu 1m', category_id: 3, price: 25000, icon: '🔌', summary: 'Cáp có dây dữ liệu — nạp firmware được.', specs: '# Liên quan: esp32-c3-st7789v-24, esp32-c3-led-ws2812, esp32-s3-n16r8-printer, folotoy-ai-passport' },
].map((p) => ({ ...base, ...p, in_stock: p.stock === 0 ? 0 : 1 }))
const catOf = (p) => cats.find((c) => c.id === p.category_id) ?? {}
const products = [...fx('shop_products').products.map((p) => ({ ...base, ...p })), ...fake].map((p) => ({ ...p, category_slug: catOf(p).slug, category_name: catOf(p).name }))
const boards = catalog.boards
const json = (res, code, d) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(d)) }

http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x')
  const p = u.pathname
  if (p === '/api/site') return json(res, 200, site)
  if (p === '/api/home') return json(res, 200, home)
  if (p === '/api/catalog') return json(res, 200, catalog)
  if (p === '/api/shop/categories') return json(res, 200, { categories: cats.map((c) => ({ ...c, n: products.filter((x) => x.category_id === c.id).length })) })
  if (p === '/api/shop/products') {
    let l = products
    const c = u.searchParams.get('category'), q = (u.searchParams.get('q') ?? '').toLowerCase()
    if (c) l = l.filter((x) => x.category_slug === c)
    if (q) l = l.filter((x) => (x.name + x.summary).toLowerCase().includes(q))
    return json(res, 200, { products: l })
  }
  let m
  if ((m = p.match(/^\/api\/shop\/products\/(.+)$/))) {
    const x = products.find((y) => y.slug === m[1])
    if (!x) return json(res, 404, { error: 'Không tìm thấy.' })
    const b = boards.find((y) => y.id === x.board_id)
    return json(res, 200, { product: { ...x, board_slug: b?.slug ?? '', board_name: b?.name ?? '' }, related: products.filter((y) => y.category_id === x.category_id && y.id !== x.id).slice(0, 4) })
  }
  if ((m = p.match(/^\/api\/boards\/(.+)$/))) {
    const b = boards.find((y) => y.slug === m[1])
    if (!b) return json(res, 404, { error: 'Không tìm thấy.' })
    const { firmwares, ...board } = b
    return json(res, 200, { board, firmwares, products: products.filter((y) => y.board_id === b.id) })
  }
  if (p === '/api/shop/cart/price' && req.method === 'POST') {
    let body = ''
    req.on('data', (d) => (body += d))
    req.on('end', () => {
      const items = JSON.parse(body).items ?? []
      const lines = items.map((i) => products.find((x) => x.id === i.id) && { ...products.find((x) => x.id === i.id), qty: i.qty }).filter(Boolean)
        .map((x) => ({ id: x.id, slug: x.slug, name: x.name, icon: x.icon, image: x.image, price: x.price, qty: x.firmware_id ? 1 : x.qty, line_total: x.price * (x.firmware_id ? 1 : x.qty), digital: !!x.firmware_id, firmware_id: x.firmware_id }))
      const subtotal = lines.reduce((s, l) => s + l.line_total, 0)
      const all = lines.every((l) => l.digital)
      const ship = all || subtotal >= 500000 ? 0 : 30000
      json(res, 200, { lines, subtotal, shipping_fee: ship, total: subtotal + ship, free_ship_over: 500000, all_digital: all })
    })
    return
  }
  json(res, 404, { error: 'Không tìm thấy.' })
}).listen(18080, '127.0.0.1', () => console.log('mock api :18080'))
