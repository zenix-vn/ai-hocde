/** Thanh phân trang: "1–50 / 112 đơn", Trước · 1 … 4 [5] 6 … 9 · Sau. Chỉ một trang thì không hiện. */
export function Pager({ page, pages, total, per, unit, onGo }: { page: number; pages: number; total: number; per: number; unit: string; onGo: (n: number) => void }) {
  if (pages <= 1) return null
  const near = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages)
  return (
    <nav className="adm-pager" aria-label="Phân trang">
      <span className="muted">{(page - 1) * per + 1}–{Math.min(page * per, total)} / {total} {unit}</span>
      <span className="sp" />
      <button type="button" className="btn btn-ghost btn-sm" disabled={page <= 1} onClick={() => onGo(page - 1)}>‹ Trước</button>
      {near.map((n, i) => (
        <span key={n} className="adm-pager-n">
          {i > 0 && n - near[i - 1] > 1 && <span className="muted" aria-hidden="true">…</span>}
          <button type="button" className={`btn btn-sm ${n === page ? 'btn-primary' : 'btn-ghost'}`} aria-label={`Trang ${n}`} aria-current={n === page ? 'page' : undefined} onClick={() => n !== page && onGo(n)}>{n}</button>
        </span>
      ))}
      <button type="button" className="btn btn-ghost btn-sm" disabled={page >= pages} onClick={() => onGo(page + 1)}>Sau ›</button>
    </nav>
  )
}
