'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { ev } from '@/lib/ev'
import { resolveIcon, splitLabel } from '@/lib/icons'
import { thumbOf } from '@/lib/img'
import { getPersonal, personalOff, setPersonalOff, stopPersonal, type PCard } from '@/lib/personal'
import { affPrice, priceLabel } from '@/lib/text'
import { useCart } from './Cart'
import { Icon } from './Icon'

/*
 * Dải sản phẩm gợi ý riêng cho từng khách. Trang tĩnh giữ nguyên; dải này chỉ tải khi khách cuộn tới gần.
 *   ctx     "product:12" | "firmware:3": trang đang xem, nhờ vậy khách mới vào lần đầu cũng có gợi ý sát
 *   exclude sản phẩm trang đã hiện sẵn (không lặp lại)
 *   need    'history': chỉ hiện khi đã biết khách quan tâm gì (trang chủ, cửa hàng)
 */
export default function ForYou({ place, ctx, title, exclude = [], need, recent }: { place: 'home' | 'shop' | 'product' | 'board'; ctx?: string; title: string; exclude?: number[]; need?: 'history'; recent?: boolean }) {
  const mark = useRef<HTMLDivElement>(null)
  const box = useRef<HTMLElement>(null)
  const { items: cart, ready } = useCart()
  const [near, setNear] = useState(false)
  const [list, setList] = useState<PCard[]>([])
  const [seen, setSeen] = useState<PCard[]>([])
  const [known, setKnown] = useState(false)
  const args = useRef({ exclude, cart })
  args.current = { exclude, cart }

  useEffect(() => {
    const el = mark.current
    if (!el) return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); setNear(true) } }, { rootMargin: '500px' })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    if (!near || !ready) return
    let live = true
    getPersonal({ ctx, recent, x: [...args.current.exclude, ...args.current.cart.map((i) => i.id)] }).then((d) => {
      if (!live) return
      setKnown(d.personal)
      setList(need === 'history' && !d.personal ? [] : d.items)
      setSeen(recent ? d.recent : [])
    }).catch(() => { /* lỗi: trang vẫn như cũ */ })
    return () => { live = false }
  }, [near, ready, ctx, need, recent])

  const show = list.length >= 2
  useEffect(() => {
    const el = box.current
    if (!show || !el) return
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); ev('rec_view', { l: place, n: list.length }) } }, { threshold: 0.3 })
    io.observe(el)
    return () => io.disconnect()
  }, [show, place, list])

  return (
    <>
      <div ref={mark} aria-hidden="true" />
      {(show || seen.length > 0) && (
        <section ref={box} className="fy" aria-label={show ? title : 'Bạn đã xem'}>
          <div className="wrap">
            {show && <>
              <div className="fy-h"><h2>{title}</h2><Why known={known} onOff={() => { setList([]); setSeen([]) }} /></div>
              <Cards place={place} list={list} />
            </>}
            {seen.length > 0 && <>
              <div className="fy-h sub"><h2>Bạn đã xem</h2>{!show && <Why known={known} onOff={() => setSeen([])} />}</div>
              <Cards place={place} list={seen} recent />
            </>}
          </div>
        </section>
      )}
    </>
  )
}

function Cards({ place, list, recent }: { place: string; list: PCard[]; recent?: boolean }) {
  return (
    <ul className={`fy-row${recent ? ' recent' : ''}`}>
      {list.map((p) => {
        const from = Number(p.variant_count) > 0 && Number(p.price_max) > Number(p.price)
        return (
          <li key={p.id}>
            <Link href={`/san-pham/${p.slug}`} prefetch={false} className="fy-card" onClick={() => ev('rec_click', { t: 'product', id: p.id, l: `${place}|${recent ? 'recent' : p.why}` })}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <span className="fy-pic">{p.image ? <img className={p.card_image ? 'framed' : undefined} src={thumbOf(p.card_image || p.image)} alt="" loading="lazy" decoding="async" /> : <Icon name={resolveIcon(p.icon) || 'box'} />}</span>
              <span className="fy-txt">
                <b>{splitLabel(p.name).text}</b>
                <span className="fy-price">{Number(p.affiliate) ? affPrice(Number(p.price)) : `${from ? 'Từ ' : ''}${priceLabel(Number(p.price))}`}</span>
                {!recent && p.reason && <small>{p.reason}</small>}
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

/** Giải thích vì sao thấy gợi ý, kèm nút tắt và xoá lịch sử. */
function Why({ known, onOff }: { known: boolean; onOff: () => void }) {
  const [msg, setMsg] = useState('')
  const [off, setOff] = useState(false)
  useEffect(() => setOff(personalOff()), [])
  async function stop() {
    try { await stopPersonal(); setOff(true); onOff() }
    catch { setMsg('Chưa xoá được, vui lòng thử lại.') }
  }
  return (
    <details className="fy-why">
      <summary>Vì sao tôi thấy mục này?</summary>
      <div>
        <p>{known ? 'Gợi ý dựa trên trang bạn đang xem và những gì bạn đã xem, thêm giỏ hoặc nạp trên ai.hocde.vn.' : 'Gợi ý dựa trên trang bạn đang xem và những món khách khác hay xem cùng.'} Việc tính gợi ý làm ngay trên máy chủ của trang này.</p>
        {msg && <p role="alert">{msg}</p>}
        {off
          ? <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setPersonalOff(false); setOff(false) }}>Bật lại gợi ý theo lịch sử</button>
          : <button type="button" className="btn btn-ghost btn-sm" onClick={stop}>Tắt và xoá lịch sử của tôi</button>}
      </div>
    </details>
  )
}
