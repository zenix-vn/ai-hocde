import { byRole, firmwaresFor, loadGraph, MAIN, slim, suggest } from '@/lib/cross'
import { splitLabel } from '@/lib/icons'

// Gợi ý cho giỏ hàng: GET /xhr/goi-y?ids=1,2,3 → nhóm phần cứng còn thiếu + firmware dùng được cho mạch trong giỏ.
// (Đường /api/* đã chuyển sang Go nên route của Next nằm ở /xhr.)
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 50)
  if (!ids.length) return Response.json({ groups: [], firmwares: [] })
  try {
    const g = await loadGraph()
    // Mạch đã có trong giỏ (qua mạch / kit / sản phẩm hoàn thiện) → không mời mua thêm món chính cho chính mạch đó,
    // nhưng vẫn gợi mạch cho firmware chạy trên mạch khác.
    const covered = new Set<number>()
    for (const id of ids) {
      const p = g.products.find((x) => Number(x.id) === id)
      if (p && MAIN.includes(p.role)) for (const b of g.pBoards.get(id) ?? []) covered.add(b)
    }
    const picks = suggest(g, { products: ids })
      .filter((x) => x.role !== 'firmware' || Number(x.price) > 0)
      .filter((x) => !MAIN.includes(x.role) || ![...(g.pBoards.get(Number(x.id)) ?? [])].some((b) => covered.has(b)))
    const groups = byRole(picks, 3).map((x) => ({ role: x.role, items: x.items.map(slim) }))
    // Firmware cho phần cứng trong giỏ (không tính sản phẩm số — đã là firmware rồi)
    const hwIds = ids.filter((id) => !(Number(g.products.find((p) => Number(p.id) === id)?.firmware_id) > 0))
    const firmwares = (hwIds.length ? firmwaresFor(g, { products: hwIds }) : []).slice(0, 6).map((f) => ({
      id: f.id, slug: f.slug, name: splitLabel(f.name).text, icon: f.icon, version: f.version, board_slug: f.board_slug, board_name: f.board_name,
      gated: f.gated, sale_price: f.sale_price, manifest: f.manifest ? 1 : 0,
    }))
    return Response.json({ groups, firmwares }, { headers: { 'Cache-Control': 'private, max-age=30' } })
  } catch {
    return Response.json({ groups: [], firmwares: [] })
  }
}
