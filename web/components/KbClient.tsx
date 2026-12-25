'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { Row } from '@/lib/api'
import { call } from '@/lib/client-api'
import { resolveIcon } from '@/lib/icons'
import { formatVnd } from '@/lib/text'
import { track } from '@/lib/ga'
import { useCart } from './Cart'
import { Icon } from './Icon'
import { BuildCard, GOAL_ICON, LEVEL_SHORT, ArticleCard } from './Kb'

/** Nút mở trợ lý AI (khung chat góc màn hình) với câu hỏi điền sẵn. */
export function AskAI({ q, label = 'Hỏi trợ lý AI', className = 'btn btn-ghost btn-sm' }: { q: string; label?: string; className?: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new CustomEvent('aihd-chat', { detail: { q } }))}>
      <Icon name="chat" /> {label}
    </button>
  )
}

const itemIcon = (it: Row) =>
  it.type === 'product' ? resolveIcon(it.product?.icon) || 'box' : it.type === 'part' ? resolveIcon(it.part?.icon) || 'chip' : 'tag'

/** Danh sách linh kiện của một công thức (cả công thức có sẵn lẫn gợi ý AI) + tổng tiền + thêm hàng shop vào giỏ. */
export function BuildItems({ items, shopTotal, estTotal, unknown = 0 }: { items: Row[]; shopTotal: number; estTotal: number; unknown?: number }) {
  const { addMany } = useCart()
  const [added, setAdded] = useState(false)
  const shopLines = items.filter((it) => !it.optional && it.product && !Number(it.product.affiliate))
  const addable = shopLines.filter((it) => !Number(it.product.variant_count) && Number(it.product.in_stock ?? 1))
  const needPick = shopLines.filter((it) => Number(it.product.variant_count) > 0)
  const unpriced = unknown || items.filter((it) => !it.optional && !Number(it.price) && !Number(it.price_hint)).length
  return (
    <div className="bi">
      <ul className="bi-list">
        {items.map((it, i) => {
          const href = it.product ? `/san-pham/${it.product.slug}` : it.part ? `/linh-kien/${it.part.slug}` : ''
          const price = Number(it.price ?? 0), hint = Number(it.price_hint ?? 0)
          return (
            <li key={i} className={`bi-row${it.optional ? ' opt' : ''}`}>
              <span className="dd-ico"><Icon name={itemIcon(it)} /></span>
              <span className="bi-main">
                <b>{href ? <Link href={href}>{it.name}</Link> : it.name}</b>
                {it.optional ? <span className="chip">Tuỳ chọn</span> : null}
                {it.type === 'part' && it.product && <span className="chip kb-shop">Có bán</span>}
                {it.note && <small>{it.note}</small>}
              </span>
              <span className="bi-qty">×{it.qty}</span>
              <span className="bi-price">
                {price > 0 ? <><b>{formatVnd(price * Number(it.qty || 1))}</b><small>tại shop</small></>
                  : hint > 0 ? <><b>~{formatVnd(hint * Number(it.qty || 1))}</b><small>tham khảo</small></>
                  : <small>chưa rõ giá</small>}
              </span>
            </li>
          )
        })}
      </ul>
      <div className="bi-sum">
        <div>
          {estTotal > 0 && <p>Ước tính tổng: <b>~{formatVnd(estTotal)}</b>{unpriced > 0 && <small> (chưa tính {unpriced} món chưa rõ giá)</small>}</p>}
          {shopTotal > 0 && <p className="muted">Trong đó mua tại AI Học Dễ: {formatVnd(shopTotal)}</p>}
          <p className="muted small">Giá tham khảo là giá thị trường phổ biến, có thể chênh tuỳ nơi bán. Món tuỳ chọn không tính vào tổng.</p>
        </div>
        {addable.length > 0 && (
          added
            ? <Link href="/gio-hang" className="btn btn-primary"><Icon name="check" /> Đã thêm — xem giỏ hàng</Link>
            : <button type="button" className="btn btn-primary" data-ev="build_cart" data-ev-l={String(addable.length)} onClick={() => {
              addMany(addable.map((it) => ({ id: Number(it.product.id), qty: Number(it.qty || 1), digital: !!Number(it.product.digital ?? 0) })))
              setAdded(true)
            }}><Icon name="cart" /> Thêm {addable.length} món của shop vào giỏ</button>
        )}
      </div>
      {needPick.length > 0 && <p className="muted small">Cần chọn phân loại: {needPick.map((it, i) => <span key={i}>{i > 0 && ', '}<Link href={`/san-pham/${it.product.slug}`}>{it.name}</Link></span>)}</p>}
    </div>
  )
}

type Opt = { value: string; label: string; n?: number }

const SOLDER: Opt[] = [
  { value: 'no', label: 'Chưa biết hàn — chỉ muốn cắm là chạy' },
  { value: 'yes', label: 'Hàn được vài mối đơn giản' },
  { value: '', label: 'Không chắc / sao cũng được' },
]
const BUDGET: Opt[] = [
  { value: '250000', label: 'Dưới 250k' }, { value: '500000', label: 'Dưới 500k' },
  { value: '1000000', label: 'Dưới 1 triệu' }, { value: '0', label: 'Chưa giới hạn' },
]
const LV_ORDER: Record<string, number> = { de: 0, vua: 1, kho: 2 }

type AIResult = Row & { items: Row[]; steps: { title: string; body: string }[]; tips: string[]; articles: Row[] }

/** Trang /tu-build: 3 câu hỏi → lọc công thức có sẵn; ô mô tả ý tưởng → AI gợi ý linh kiện + các bước. */
export function BuildFinder({ builds, goals, aiOn, chatOn }: { builds: Row[]; goals: Opt[]; aiOn: boolean; chatOn: boolean }) {
  const [goal, setGoal] = useState('')
  const [solder, setSolder] = useState('')
  const [budget, setBudget] = useState('0')
  const [idea, setIdea] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ai, setAI] = useState<AIResult | null>(null)

  const list = useMemo(() => {
    const max = Number(budget)
    return builds
      .filter((b) => !goal || b.goal === goal)
      .filter((b) => solder !== 'no' || !Number(b.solder))
      .filter((b) => !max || !Number(b.est_total) || Number(b.est_total) <= max)
      .sort((a, b) => (LV_ORDER[a.level] ?? 1) - (LV_ORDER[b.level] ?? 1) || Number(b.featured) - Number(a.featured))
  }, [builds, goal, solder, budget])
  const usedGoals = goals.filter((g) => builds.some((b) => b.goal === g.value))

  async function ask() {
    if (busy) return
    setErr(''); setBusy(true); setAI(null)
    track('build_ai', { goal, solder, budget })
    try {
      const r = await call<AIResult>('/api/builds/ai', { method: 'POST', admin: true, json: { idea, goal, solder, budget: Number(budget) } })
      setAI(r)
      setTimeout(() => document.getElementById('ket-qua-ai')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <div className="bf">
        <fieldset className="bf-q">
          <legend><span className="bf-n">1</span> Bạn muốn làm gì?</legend>
          <div className="bf-goals" role="radiogroup" aria-label="Mục tiêu">
            <button type="button" role="radio" aria-checked={!goal} className={`bf-goal${!goal ? ' on' : ''}`} onClick={() => setGoal('')}>
              <span className="dd-ico"><Icon name="layers" /></span><span>Chưa biết — cho tôi xem hết</span>
            </button>
            {goals.map((g) => (
              <button key={g.value} type="button" role="radio" aria-checked={goal === g.value} className={`bf-goal${goal === g.value ? ' on' : ''}`} onClick={() => setGoal(g.value)}>
                <span className="dd-ico"><Icon name={GOAL_ICON[g.value] ?? 'cube'} /></span>
                <span>{g.label}{!usedGoals.includes(g) && <small>chưa có công thức — hỏi AI</small>}</span>
              </button>
            ))}
          </div>
        </fieldset>
        <div className="bf-row">
          <fieldset className="bf-q">
            <legend><span className="bf-n">2</span> Bạn đã biết hàn mạch chưa?</legend>
            <div className="bf-opts" role="radiogroup" aria-label="Kỹ năng hàn">
              {SOLDER.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={solder === o.value} className={`bf-opt${solder === o.value ? ' on' : ''}`} onClick={() => setSolder(o.value)}>
                  <span className="v-radio" aria-hidden="true" />{o.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="bf-q">
            <legend><span className="bf-n">3</span> Ngân sách khoảng bao nhiêu?</legend>
            <div className="bf-opts chips-row" role="radiogroup" aria-label="Ngân sách">
              {BUDGET.map((o) => (
                <button key={o.value} type="button" role="radio" aria-checked={budget === o.value} className={`bf-chip${budget === o.value ? ' on' : ''}`} onClick={() => setBudget(o.value)}>{o.label}</button>
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <div className="sec-row bf-res-h">
        <div className="sec-head">
          <h2>{list.length ? `Gợi ý cho bạn (${list.length})` : 'Chưa có công thức khớp'}</h2>
          <p>{list.length ? 'Sắp xếp từ dễ tới khó. Mỗi công thức có đủ danh sách linh kiện, sơ đồ nối và từng bước làm.' : aiOn ? 'Thử nới điều kiện, hoặc mô tả ý tưởng để AI gợi ý ngay bên dưới.' : 'Thử nới điều kiện ở trên.'}</p>
        </div>
      </div>
      {list.length > 0 && <div className="grid g3">{list.map((b) => <BuildCard key={b.slug} b={b} />)}</div>}

      {aiOn && (
        <div className="card bf-ai" id="hoi-ai">
          <div className="bf-ai-h">
            <span className="ico"><Icon name="sparkle" /></span>
            <div>
              <h2>Có ý tưởng riêng? Để AI gợi ý</h2>
              <p>Mô tả bạn muốn làm gì — AI chọn linh kiện (ưu tiên hàng có sẵn ở shop), ước tính chi phí và các bước, theo các lựa chọn ở trên.</p>
            </div>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); ask() }}>
            <label htmlFor="bf-idea" className="sr">Ý tưởng của bạn</label>
            <textarea id="bf-idea" rows={3} maxLength={800} value={idea} onChange={(e) => setIdea(e.target.value)}
              placeholder="VD: Một chiếc đèn ngủ tự bật khi có người đi qua, đổi màu theo nhiệt độ phòng, cắm sạc điện thoại là chạy." />
            <div className="bf-ai-go">
              <button className="btn btn-primary" disabled={busy || idea.trim().length < 8}>
                {busy ? <><span className="spin" aria-hidden="true" /> AI đang nghĩ… (10–30 giây)</> : <><Icon name="sparkle" /> Gợi ý bằng AI</>}
              </button>
              <small className="muted">Gợi ý do AI tạo, nên kiểm tra lại trước khi mua. Miễn phí, giới hạn số lần mỗi ngày.</small>
            </div>
            {err && <p className="err" role="alert">{err}</p>}
          </form>
        </div>
      )}

      {ai && <AIBuild r={ai} idea={idea} chatOn={chatOn} />}
    </>
  )
}

function AIBuild({ r, idea, chatOn }: { r: AIResult; idea: string; chatOn: boolean }) {
  const fw = r.firmware as Row | undefined
  const match = r.match as Row | undefined
  return (
    <section className="card bf-out" id="ket-qua-ai" aria-live="polite">
      <span className="kb-card-cat"><Icon name="sparkle" /> AI gợi ý</span>
      <h2>{r.title}</h2>
      <p className="lead">{r.summary}</p>
      {r.items.length > 0 && (
        <div className="kb-facts">
          <span className={`lv lv-${r.level}`}>{LEVEL_SHORT[r.level] ?? r.level_name}</span>
          <span>{r.solder ? 'Cần hàn' : 'Không cần hàn'}</span>
          {Number(r.minutes) > 0 && <span>~{r.minutes} phút</span>}
        </div>
      )}
      {match && <div className="callout">Đã có công thức chi tiết gần giống: <Link href={`/tu-build/${match.slug}`}><b>{match.title}</b></Link> — có sơ đồ nối và hướng dẫn từng bước.</div>}
      {r.items.length > 0 && <>
        <h3>Linh kiện cần chuẩn bị</h3>
        <BuildItems items={r.items} shopTotal={Number(r.shop_total)} estTotal={Number(r.est_total)} unknown={Number(r.unknown)} />
      </>}
      {fw && (
        <div className="bf-fw">
          <span className="dd-ico"><Icon name="download" /></span>
          <span><b>Có firmware sẵn: {fw.name}</b><small>Nạp ngay trên trình duyệt, không cần lập trình.</small></span>
          <Link className="btn btn-ghost btn-sm" href={`/mach/${fw.board_slug}?fw=${fw.slug}`}>Xem firmware</Link>
        </div>
      )}
      {r.steps.length > 0 && <>
        <h3>Các bước</h3>
        <ol className="bf-steps">{r.steps.map((s, i) => <li key={i}><b>{s.title}</b>{s.body && <p>{s.body}</p>}</li>)}</ol>
      </>}
      {r.tips.length > 0 && <div className="callout warn"><b>Lưu ý:</b><ul>{r.tips.map((t, i) => <li key={i}>{t}</li>)}</ul></div>}
      {r.articles.length > 0 && <>
        <h3>Nên đọc trước</h3>
        <div className="grid g3">{r.articles.map((a) => <ArticleCard key={a.slug} a={a} />)}</div>
      </>}
      {chatOn && <p className="bf-more"><AskAI q={`Mình muốn làm: ${idea.trim()}. AI đã gợi ý "${r.title}". Mình cần hỏi thêm: `} label="Hỏi thêm trợ lý AI về phương án này" /></p>}
    </section>
  )
}
