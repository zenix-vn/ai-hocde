import 'server-only'
import { api, type Row } from './api'
import { norm } from './search'
import { splitLabel } from './icons'

/*
 * Gợi ý chéo (cross-sell) giữa firmware ⇄ mạch ⇄ kit ⇄ vỏ in 3D ⇄ linh kiện ⇄ sản phẩm hoàn thiện.
 *
 * Quan hệ được suy ra từ dữ liệu sẵn có, không cần bảng mới:
 *   · products.board_id    — sản phẩm phần cứng này là / chứa / vừa mạch nào
 *   · products.firmware_id — sản phẩm số phân phối firmware nào (firmware lại thuộc một mạch)
 *   · dòng ẩn trong ô "Thông số" của sản phẩm:  # Liên quan: slug-a, slug-b
 *     (dòng bắt đầu bằng # không hiện ra trang). Mỗi slug là slug của sản phẩm, firmware hoặc mạch.
 *     Dùng cho quan hệ nhiều-nhiều: vỏ in 3D dành riêng một firmware, linh kiện vừa nhiều mạch, phụ kiện hay mua kèm…
 *     Viết "Dùng với" hay "Mua kèm" thay cho "Liên quan" cũng được.
 */

export type Role = 'kit' | 'board' | 'device' | 'case' | 'part' | 'firmware' | 'software' | 'other'

export const ROLES: Record<Role, { one: string; many: string; icon: string; hint: string }> = {
  kit: { one: 'Bộ kit', many: 'Bộ kit trọn gói', icon: 'box', hint: 'Đủ linh kiện, nạp sẵn firmware' },
  board: { one: 'Mạch', many: 'Mạch ESP32', icon: 'board', hint: 'Mạch chạy được firmware này' },
  device: { one: 'Sản phẩm hoàn thiện', many: 'Sản phẩm hoàn thiện', icon: 'sparkle', hint: 'Dùng ngay, không cần lắp' },
  case: { one: 'Vỏ in 3D', many: 'Vỏ & phụ kiện in 3D', icon: 'cube', hint: 'Vừa khít mạch, in sẵn' },
  part: { one: 'Linh kiện', many: 'Linh kiện & phụ kiện', icon: 'chip', hint: 'Màn hình, cáp, cảm biến…' },
  firmware: { one: 'Firmware', many: 'Firmware', icon: 'download', hint: 'Nạp ngay trên trình duyệt' },
  software: { one: 'Phần mềm', many: 'Phần mềm', icon: 'terminal', hint: 'Ứng dụng đi kèm' },
  other: { one: 'Sản phẩm', many: 'Sản phẩm khác', icon: 'box', hint: '' },
}
/** Thứ tự hiển thị nhóm phần cứng: trọn bộ trước, rồi mạch, rồi đồ "gắn thêm". */
export const HW_ORDER: Role[] = ['kit', 'device', 'board', 'case', 'part', 'software', 'other']

/** Vai trò của sản phẩm, đoán theo slug + tên danh mục (admin chỉ cần đặt tên danh mục hợp lý). */
export function roleOf(p: Row): Role {
  if (Number(p.firmware_id) > 0) return 'firmware'
  const s = norm(`${p.category_slug ?? ''} ${p.category_name ?? ''}`)
  if (/kit/.test(s)) return 'kit'
  if (/3d|in-3d|\bvo\b/.test(s)) return 'case'
  if (/hoan[- ]thien|thiet[- ]bi|do[- ]choi|robot hoan/.test(s)) return 'device'
  if (/phan[- ]mem|software|ung[- ]dung|\bapp\b/.test(s)) return 'software'
  if (/firmware/.test(s)) return 'firmware'
  if (/mach|board|esp32/.test(s)) return 'board'
  if (/linh[- ]kien|phu[- ]kien|man[- ]hinh|module|cam[- ]bien|cap/.test(s)) return 'part'
  return 'other'
}

const LINK_RE = /^#\s*(li[eê]n quan|d[uù]ng v[oớ]i|mua k[eè]m)\s*[:|]\s*(.+)$/i

/** Các slug trong dòng "# Liên quan: …" của ô thông số. */
export function linkSlugs(specs: string | null | undefined): string[] {
  const out: string[] = []
  for (const raw of String(specs ?? '').split(/\r?\n/)) {
    const m = LINK_RE.exec(raw.trim())
    if (m) for (const s of m[2].split(/[,;\s]+/)) if (s.trim()) out.push(s.trim().toLowerCase())
  }
  return out
}

export interface Graph {
  products: Row[]
  boards: Row[]
  firmwares: Row[]
  /** product id → mạch, firmware, sản phẩm có quan hệ trực tiếp */
  pBoards: Map<number, Set<number>>
  pFws: Map<number, Set<number>>
  pLinks: Map<number, Set<number>>
  boardById: Map<number, Row>
  fwById: Map<number, Row>
}

const add = <K, V>(m: Map<K, Set<V>>, k: K, v: V) => { let s = m.get(k); if (!s) m.set(k, (s = new Set())); s.add(v) }

let cache: { at: number; g: Promise<Graph> } | null = null
const TTL = 60_000

/** Bỏ đồ thị đang nhớ (admin vừa sửa dữ liệu). */
export function clearGraph() { cache = null }

/** Đồ thị sản phẩm, giữ 60 giây trong bộ nhớ (danh sách sản phẩm nhỏ, đổi không thường xuyên). */
export function loadGraph(): Promise<Graph> {
  if (cache && Date.now() - cache.at < TTL) return cache.g
  const g = build().catch((e) => { cache = null; throw e })
  cache = { at: Date.now(), g }
  return g
}

async function build(): Promise<Graph> {
  const [cat, shop] = await Promise.all([
    api<{ boards: Row[] }>('/api/catalog'),
    api<{ products: Row[] }>('/api/shop/products').catch(() => null),
  ])
  const boards: Row[] = (cat?.boards ?? []).map(({ firmwares, ...b }) => ({ ...b, _fws: firmwares ?? [] }))
  const firmwares: Row[] = boards.flatMap((b) => (b._fws as Row[]).map((f) => ({ ...f, board_id: b.id, board_slug: b.slug, board_name: b.name })))
  const list = shop?.products ?? []
  // Danh sách sản phẩm của API không kèm ô thông số → lấy chi tiết từng sản phẩm (song song, tối đa 8 cùng lúc).
  const specs = new Map<number, string>()
  const vlists = new Map<number, Row[]>()
  for (let i = 0; i < list.length; i += 8) {
    await Promise.all(list.slice(i, i + 8).map(async (p) => {
      const d = await api<{ product: Row; variants?: Row[] }>(`/api/shop/products/${encodeURIComponent(p.slug)}`).catch(() => null)
      if (d?.variants?.length) vlists.set(p.id, d.variants)
      // Phụ kiện mua kèm (ô admin) tính như dòng "# Liên quan:" → gợi ý "Thường mua kèm" trong giỏ hàng.
      const add = String(d?.product?.addons ?? '').trim()
      specs.set(p.id, String(d?.product?.specs ?? '') + (add ? `\n# Mua kèm: ${add}` : ''))
    }))
  }
  const products: Row[] = list.map((p) => ({ ...p, role: roleOf(p), variants: vlists.get(p.id) ?? [] }))
  const boardById = new Map(boards.map((b) => [Number(b.id), b]))
  const fwById = new Map(firmwares.map((f) => [Number(f.id), f]))
  const bySlug = { p: new Map(products.map((p) => [String(p.slug).toLowerCase(), p])), b: new Map(boards.map((b) => [String(b.slug).toLowerCase(), b])), f: new Map(firmwares.map((f) => [String(f.slug).toLowerCase(), f])) }

  const pBoards = new Map<number, Set<number>>(), pFws = new Map<number, Set<number>>(), pLinks = new Map<number, Set<number>>()
  for (const p of products) {
    const id = Number(p.id)
    if (Number(p.board_id) > 0) add(pBoards, id, Number(p.board_id))
    const fw = fwById.get(Number(p.firmware_id))
    if (fw) { add(pFws, id, Number(fw.id)); add(pBoards, id, Number(fw.board_id)) }
    for (const s of linkSlugs(specs.get(id))) {
      const q = bySlug.p.get(s), b = bySlug.b.get(s), f = bySlug.f.get(s)
      if (q && q.id !== p.id) { add(pLinks, id, Number(q.id)); add(pLinks, Number(q.id), id) } // hai chiều
      if (b) add(pBoards, id, Number(b.id))
      if (f) { add(pFws, id, Number(f.id)); add(pBoards, id, Number(f.board_id)) }
    }
  }
  return { products, boards, firmwares, pBoards, pFws, pLinks, boardById, fwById }
}

export interface Ctx { products?: number[]; firmwares?: number[]; boards?: number[] }
export interface Pick extends Row { role: Role; reason: string; score: number }

/** Mở rộng ngữ cảnh: sản phẩm → mạch + firmware của nó; firmware → mạch của nó. */
function expand(g: Graph, ctx: Ctx) {
  const P = new Set((ctx.products ?? []).map(Number))
  const F = new Set((ctx.firmwares ?? []).map(Number))
  const B = new Set((ctx.boards ?? []).map(Number))
  for (const id of P) { for (const b of g.pBoards.get(id) ?? []) B.add(b); for (const f of g.pFws.get(id) ?? []) F.add(f) }
  for (const f of F) { const fw = g.fwById.get(f); if (fw) B.add(Number(fw.board_id)) }
  return { P, F, B }
}

const boardName = (g: Graph, id: number) => splitLabel(g.boardById.get(id)?.name).text
const fwName = (g: Graph, id: number) => splitLabel(g.fwById.get(id)?.name).text

/**
 * Sản phẩm nên gợi ý cho một ngữ cảnh (đang xem sản phẩm / firmware / mạch, hoặc các món trong giỏ).
 * Điểm: liên kết tay (100) > dành cho đúng firmware (70) > cùng mạch (40). Hết hàng xuống cuối.
 * Đồ đã gắn firmware riêng (vd. vỏ HUD) chỉ hiện khi ngữ cảnh có đúng firmware đó hoặc không nói firmware nào.
 */
export function suggest(g: Graph, ctx: Ctx, opt: { exclude?: number[]; roles?: Role[]; limit?: number } = {}): Pick[] {
  const { P, F, B } = expand(g, ctx)
  const skip = new Set([...(opt.exclude ?? []), ...P].map(Number))
  const out: Pick[] = []
  for (const p of g.products) {
    const id = Number(p.id)
    if (skip.has(id)) continue
    const role = p.role as Role
    if (opt.roles && !opt.roles.includes(role)) continue
    let score = 0, reason = ''
    const linked = [...P].some((x) => g.pLinks.get(x)?.has(id))
    const fws = g.pFws.get(id) ?? new Set<number>()
    const fwHit = [...fws].find((f) => F.has(f))
    const bHit = [...(g.pBoards.get(id) ?? [])].find((b) => B.has(b))
    if (linked) { score = 100; reason = 'Thường mua kèm' }
    else if (fwHit !== undefined && role !== 'firmware') { score = 70; reason = `Dành cho ${fwName(g, fwHit)}` }
    else if (bHit !== undefined) {
      // đồ dành riêng firmware khác (cùng mạch) → không gợi ý khi đang xem một firmware cụ thể
      const own = role !== 'firmware' && fws.size > 0 && F.size > 0
      score = own ? 0 : 40
      const bn = boardName(g, bHit)
      reason = role === 'firmware' ? `Chạy trên ${bn}` : role === 'kit' ? (/^$|không màn/i.test(String(g.boardById.get(bHit)?.display ?? '')) ? 'Trọn bộ, gồm mạch' : 'Trọn bộ, gồm mạch và màn hình') : role === 'device' ? `Dùng ngay · mạch ${bn}` : role === 'board' ? `Mạch ${bn}` : `Vừa ${bn}`
    }
    if (score <= 0) continue
    if (role === 'kit') score += 6
    if (!Number(p.in_stock)) score -= 30
    out.push({ ...p, role, reason, score })
  }
  out.sort((a, b) => b.score - a.score || Number(b.featured) - Number(a.featured) || Number(a.position ?? 0) - Number(b.position ?? 0))
  return opt.limit ? out.slice(0, opt.limit) : out
}

/** Gom theo vai trò, theo thứ tự HW_ORDER (firmware để riêng). */
export function byRole(picks: Pick[], per = 4): { role: Role; items: Pick[] }[] {
  return HW_ORDER.map((role) => ({ role, items: picks.filter((p) => p.role === role).slice(0, per) })).filter((x) => x.items.length)
}

/** Firmware chạy được trên phần cứng của ngữ cảnh (vd. mạch vừa mua). */
export function firmwaresFor(g: Graph, ctx: Ctx): Row[] {
  const { F, B } = expand(g, ctx)
  return g.firmwares.filter((f) => B.has(Number(f.board_id)) || F.has(Number(f.id)))
}

/** Vai trò "món chính" — mạch, kit, sản phẩm hoàn thiện thay thế nhau. */
export const MAIN: Role[] = ['kit', 'device', 'board']

/** Gói "mua cùng" kiểu Amazon: món chính + tối đa 3 món khác vai trò, còn hàng. */
export function bundle(picks: Pick[], self: Row | null, max = 3): Pick[] {
  const used = new Set<Role>(self ? [roleOf(self)] : [])
  // mạch, kit, sản phẩm hoàn thiện thay thế nhau (kit đã gồm mạch) → chỉ một trong ba
  if (['kit', 'device', 'board'].some((r) => used.has(r as Role))) MAIN.forEach((r) => used.add(r))
  const out: Pick[] = []
  for (const p of picks) {
    if (out.length >= max) break
    if (!Number(p.in_stock) || Number(p.affiliate) === 1 || used.has(p.role)) continue
    if (p.role === 'firmware' && Number(p.price) <= 0) continue // firmware miễn phí: đã có lời mời nạp riêng
    out.push(p); used.add(p.role)
    if (MAIN.includes(p.role)) MAIN.forEach((r) => used.add(r))
  }
  return out
}

/** Phiên bản gọn gửi xuống trình duyệt. */
export const slim = (p: Row) => ({
  id: Number(p.id), slug: p.slug, name: p.name, icon: p.icon, image: p.image, price: Number(p.price), compare_price: Number(p.compare_price ?? 0),
  in_stock: Number(p.in_stock), digital: Number(p.firmware_id) > 0, affiliate: Number(p.affiliate) === 1, role: p.role as Role, reason: p.reason ?? '', variants: Number(p.variant_count ?? 0),
  /** Phân loại rút gọn để chọn ngay trong dòng gợi ý (không phải rời trang). */
  vlist: ((p.variants ?? []) as Row[]).map(vlite),
})
export const vlite = (v: Row) => ({ id: Number(v.id), name: String(v.name), price: Number(v.price), in_stock: !!v.in_stock, image: String(v.image ?? '') })
export type Slim = ReturnType<typeof slim>
