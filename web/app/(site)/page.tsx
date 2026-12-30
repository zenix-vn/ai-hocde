import { plainText } from '@/lib/rte'
import { RichText } from '@/components/RichText'
import Link from 'next/link'
import { api, getSite, type Row } from '@/lib/api'
import { dateVN, formatVnd, lines } from '@/lib/text'
import { resolveIcon, rich, splitLabel } from '@/lib/icons'
import { Badges, SerialBox } from '@/components/Fw'
import { YouTube } from '@/components/Client'
import { Icon } from '@/components/Icon'
import HeroArt from '@/components/HeroArt'
import ProductCard from '@/components/ProductCard'
import { ArticleCard, BuildCard } from '@/components/Kb'
import { sellerOf } from '@/lib/seller'
import Community from '@/components/Community'
import { TourButton } from '@/components/Tour'
import Discover from '@/components/Discover'
import ForYou from '@/components/ForYou'
import { discoverPool } from '@/lib/discover'
import '../home.css'
import '../learn.css'
import { homeShelf } from '@/lib/shelf'

const STEPS = [
  { icon: 'usb', t: 'Cắm cáp USB', d: 'Dùng cáp USB có truyền dữ liệu (không phải cáp chỉ sạc) nối mạch với máy tính hoặc điện thoại (Android, iPhone cổng USB-C).' },
  { icon: 'board', t: 'Chọn đúng mạch', d: 'Mở menu Firmware theo mạch, chọn mạch và màn hình bạn đang có.' },
  { icon: 'bolt', t: 'Bấm “Kết nối & nạp”', d: 'Chọn mạch trong danh sách trình duyệt hiện ra, bấm “Đồng ý” và chờ báo xong.' },
  { icon: 'book', t: 'Làm theo hướng dẫn', d: 'Mỗi firmware có hướng dẫn riêng: cài Wi-Fi, ghép Bluetooth, dùng nút bấm.' },
]

type Perk = { icon: string; t: string; d: string; href?: string }
// Dải cam kết dưới hero: bảo hành/đổi trả, giao hàng, hotline lấy từ cài đặt "Người bán & chính sách".
function perksOf(s: Record<string, string>): Perk[] {
  const x = sellerOf(s)
  const out: Perk[] = []
  if (x.warrantyMonths || x.returnDays) out.push({ icon: 'shield', t: [x.warrantyMonths && `Bảo hành ${x.warrantyMonths} tháng`, !x.warrantyMonths && x.returnDays && 'Đổi trả'].filter(Boolean).join(''),
    d: x.returnDays ? `Đổi mới trong ${x.returnDays} ngày nếu lỗi NSX` : 'Xem chính sách bảo hành', href: x.policyUrl || undefined })
  out.push({ icon: 'truck', t: 'Giao toàn quốc · COD', d: x.shipFee && x.freeOver ? `Miễn phí giao từ ${formatVnd(x.freeOver)}` : x.shipFee ? 'Trả tiền khi nhận hoặc VietQR' : 'Miễn phí giao hàng' })
  if (x.phone) out.push({ icon: 'phone', t: `Zalo ${x.phone}`, d: x.hours ? `Hỗ trợ kỹ thuật ${x.hours.replace(/ tất cả các ngày$/, ' mỗi ngày')}` : 'Hỗ trợ kỹ thuật, tư vấn chọn mạch', href: `tel:${x.tel}` })
  out.push({ icon: 'download', t: 'Firmware tải ngay', d: 'Nạp trên trình duyệt, hướng dẫn tiếng Việt' })
  if (out.length < 4) out.push({ icon: 'book', t: 'Hướng dẫn tiếng Việt', d: 'Từng bước, có video minh hoạ' })
  return out.slice(0, 4)
}

export default async function Home() {
  const [site, home, shop, cats, kbB, kbA, kbP, course] = await Promise.all([
    getSite(),
    api<{ boards: Row[]; latest: Row[]; featured: Row[] }>('/api/home'),
    api<{ products: Row[] }>('/api/shop/products').catch(() => null),
    api<{ categories: Row[] }>('/api/shop/categories').catch(() => null),
    api<{ builds: Row[] }>('/api/builds').catch(() => null),
    api<{ articles: Row[] }>('/api/kb/articles').catch(() => null),
    api<{ parts: Row[] }>('/api/kb/parts').catch(() => null),
    api<{ n: number }>('/api/lessons').catch(() => null),
  ])
  const s = site?.settings ?? {}
  const { boards = [], latest = [] } = home ?? {}
  const products = homeShelf(shop?.products ?? [])
  const categories = cats?.categories ?? []
  const videos = lines(s.home_videos, 3)
  const faq = (s.home_faq ?? '').split(/\r?\n\s*\r?\n/).map((x) => x.trim()).filter(Boolean)
  const shopOn = s.shop_enabled !== '0'
  const showShop = shopOn && (products.length > 0 || categories.length > 0)
  // Nền xen kẽ trơn / .alt theo thứ tự các khối thực sự hiện ra.
  // Kênh kiến thức: chỉ hiện khi đã có công thức / bài viết được bật.
  const builds = (kbB?.builds ?? []).slice(0, 3)
  const articles = (kbA?.articles ?? []).slice(0, builds.length ? 4 : 6)
  const nLessons = Number(course?.n ?? 0)
  const showKb = builds.length > 0 || articles.length > 0 || nLessons > 0
  const pool = discoverPool({
    menu: site?.menu ?? [], builds: kbB?.builds ?? [], articles: kbA?.articles ?? [], parts: kbP?.parts ?? [],
    products: shopOn ? shop?.products ?? [] : [], latest, boards,
  })
  const order = [showShop && 'shop', 'boards', showKb && 'kb', 'steps', videos.length > 0 && 'video', faq.length > 0 && 'faq'].filter(Boolean)
  const bg = (k: string) => (order.indexOf(k) % 2 ? 'alt' : undefined)
  const faqLd = faq.length ? {
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: faq.map((block) => {
      const [q, ...rest] = block.split(/\r?\n/)
      return { '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: rest.join(' ').replace(/<[^>]+>/g, '').trim() } }
    }),
  } : null
  return (
    <main id="main" className="home-page">
      {faqLd && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, '\\u003c') }} />}
      {pool.length >= 4 && <Discover pool={pool} />}
      <div className="hero">
        <div className="wrap hero-grid">
          <div>
            <div className="eyebrow"><span className="dot" /> {splitLabel(s.hero_pill).text}</div>
            <h1 dangerouslySetInnerHTML={{ __html: rich(s.hero_title) }} />
            <p className="lead" dangerouslySetInnerHTML={{ __html: rich(s.hero_lead) }} />
            <div className="cta">
              <a className="btn btn-primary btn-lg cta-fw" href="#chon-mach"><Icon name="bolt" /> Chọn mạch &amp; nạp firmware</a>
              {shopOn && <Link className="btn btn-ghost btn-lg cta-shop" href="/cua-hang"><Icon name="cart" /> Mua kit &amp; linh kiện</Link>}
              <Link className="btn btn-ghost btn-lg cta-guide" href="/huong-dan/nap-firmware"><Icon name="book" /> Hướng dẫn cho người mới</Link>
            </div>
            <TourButton className="tour-open"><Icon name="navigate" /> Chưa biết bắt đầu từ đâu? Để mình chỉ đường</TourButton>
            <ul className="trust">
              <li><Icon name="check-circle" /> Nạp ngay trên trình duyệt</li>
              <li><Icon name="globe" /> Chrome trên máy tính, điện thoại</li>
              <li><Icon name="book" /> Hướng dẫn tiếng Việt từng bước</li>
            </ul>
          </div>
          <div className="hero-art">
            <HeroArt />
            {latest.length > 0 && (
              <div className="hero-latest">
                <h2>Firmware mới cập nhật</h2>
                {latest.map((f) => (
                  <Link key={f.id} className="mini" href={`/mach/${f.board_slug}?fw=${f.slug}`}>
                    <span className="dd-ico"><Icon name={resolveIcon(f.icon) || 'chip'} /></span>
                    <span><b>{splitLabel(f.name).text}</b><small>{f.board_name} · v{f.version} · {dateVN(f.release_date)}</small></span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showShop && (
        <div className="perks" aria-label="Mua hàng tại AI Học Dễ">
          <div className="wrap perks-row">
            {perksOf(s).map((x) => {
              const inner = <><span className="perk-ico"><Icon name={x.icon} /></span><span><b>{x.t}</b><small>{x.d}</small></span></>
              return x.href?.startsWith('/') ? <Link key={x.t} className="perk" href={x.href}>{inner}</Link>
                : x.href ? <a key={x.t} className="perk" href={x.href}>{inner}</a>
                : <div key={x.t} className="perk">{inner}</div>
            })}
          </div>
        </div>
      )}

      {showShop && (
        <section id="cua-hang" className={['shop-home', bg('shop')].filter(Boolean).join(' ')}>
          <div className="wrap">
            <div className="sec-row">
              <div className="sec-head">
                <span className="eyebrow-t">Cửa hàng</span>
                <h2>Kit, mạch &amp; firmware</h2>
                <p>Đã kiểm tra, có sẵn firmware và hướng dẫn tiếng Việt — mua về cắm điện là chạy.</p>
              </div>
              <Link className="btn btn-ghost" href="/cua-hang">Vào cửa hàng <Icon name="arrow-right" /></Link>
            </div>
            {categories.length > 0 && (
              <nav className="cat-tiles" aria-label="Danh mục sản phẩm">
                {categories.map((k) => (
                  <Link key={k.id} href={`/cua-hang?c=${k.slug}`} className={`cat-tile tone-${Number(k.id) % 4}${k.n ? '' : ' soon'}`}>
                    <span className="cat-ico"><Icon name={resolveIcon(k.icon) || 'box'} /></span>
                    <span className="cat-txt"><b>{splitLabel(k.name).text}</b><small>{k.n ? `${k.n} sản phẩm` : 'Sắp có hàng'}</small></span>
                    <Icon name="chevron-right" />
                  </Link>
                ))}
              </nav>
            )}
            {products.length > 0 ? (
              <div className="grid g4 shelf">{products.map((p) => <ProductCard key={p.id} p={p} />)}</div>
            ) : (
              <div className="card empty">Cửa hàng đang lên kệ sản phẩm — quay lại sau nhé.</div>
            )}
            {(shop?.products?.length ?? 0) > products.length && (
              <div className="shelf-more"><Link className="btn btn-ghost" href="/cua-hang">Xem tất cả {shop?.products.length} sản phẩm <Icon name="arrow-right" /></Link></div>
            )}
          </div>
        </section>
      )}

      {showShop && <ForYou place="home" title="Dành cho bạn" need="history" recent />}

      <section id="chon-mach" className={bg('boards')}>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow-t">Bắt đầu</span><h2>{s.home_boards_title}</h2><RichText html={s.home_boards_lead} /></div>
          <div className="grid g3 boards">
            {boards.map((b) => (
              <Link key={b.id} className="card board" href={`/mach/${b.slug}`}>
                <div className="ico"><Icon name={resolveIcon(b.icon) || 'board'} /></div>
                <h3>{splitLabel(b.name).text}</h3>
                <div className="chips"><Badges b={b} /></div>
                <p>{plainText(b.summary)}</p>
                <div className={`go ${b.n ? 'ok' : 'soon'}`}>
                  <span>{b.n ? `${b.n} firmware · Nạp ngay` : 'Sắp có firmware'}</span>
                  <Icon name="arrow-right" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {showKb && (
        <section id="tu-hoc" className={bg('kb')}>
          <div className="wrap">
            <div className="sec-row">
              <div className="sec-head"><span className="eyebrow-t">Học &amp; tự làm</span><h2>Mới bắt đầu với ESP32?</h2><p>Chọn thứ bạn muốn làm, nhận công thức đủ linh kiện và từng bước — hoặc đọc kiến thức nền dễ hiểu. Có trợ lý AI trả lời bằng tiếng Việt.</p></div>
              <div className="kb-home-go">
                {builds.length > 0 && <Link href="/tu-build" className="btn btn-primary"><Icon name="cube" /> Tự build sản phẩm</Link>}
                {articles.length > 0 && <Link href="/kien-thuc" className="btn btn-ghost"><Icon name="book" /> Kiến thức</Link>}
              </div>
            </div>
            {nLessons > 0 && (
              <div className="card ls-home">
                <span className="dd-ico"><Icon name="terminal" /></span>
                <div><h3>Học lập trình ESP32 từ con số 0</h3><p>{nLessons} bài miễn phí cho học sinh STEM và người mới: từ nháy LED tới thiết bị IoT, có sơ đồ nối dây và mã nguồn.</p></div>
                <Link href="/hoc-lap-trinh" className="btn btn-primary">Vào học <Icon name="arrow-right" /></Link>
              </div>
            )}
            {builds.length > 0 && <div className="grid g3 m-rail">{builds.map((b) => <BuildCard key={b.slug} b={b} />)}</div>}
            {articles.length > 0 && <div className={`grid ${builds.length ? 'g4' : 'g3'} kb-home-arts m-rail`}>{articles.map((a) => <ArticleCard key={a.slug} a={a} />)}</div>}
          </div>
        </section>
      )}

      <section id="nap-firmware" className={bg('steps')}>
        <div className="wrap">
          <div className="sec-head"><span className="eyebrow-t">Cách nạp</span><h2>Nạp firmware online trong 4 bước</h2><p>Mở trang bằng Chrome trên máy tính hoặc điện thoại (Android, iPhone cổng USB-C), không cần cài phần mềm nạp.</p></div>
          <div className="steps m-rail">
            {STEPS.map((st, i) => (
              <div key={i} className="card step">
                <span className="num" aria-hidden="true">{i + 1}</span>
                <div className="ico"><Icon name={st.icon} /></div>
                <h3>{st.t}</h3>
                <p>{st.d}</p>
              </div>
            ))}
          </div>
          <SerialBox />
        </div>
      </section>

      {videos.length > 0 && (
        <section id="video" className={bg('video')}>
          <div className="wrap">
            <div className="sec-head"><span className="eyebrow-t">Video</span><h2>Video hướng dẫn</h2><p>Xem từng bước từ lắp ráp, nạp firmware đến cài đặt.</p></div>
            <div className="grid g3 m-rail">
              {videos.map(([yt, title, desc], i) => (
                <div key={i} className="card"><YouTube id={yt} title={title} /><h3>{title}</h3><p>{desc}</p></div>
              ))}
            </div>
          </div>
        </section>
      )}

      <Community x={sellerOf(s)} />

      {faq.length > 0 && (
        <section id="hoi-dap" className={bg('faq')}>
          <div className="wrap narrow">
            <div className="sec-head"><span className="eyebrow-t">Hỏi đáp</span><h2>Câu hỏi thường gặp</h2></div>
            {faq.map((block, i) => {
              const [q, ...rest] = block.split(/\r?\n/)
              return <details key={i}><summary>{q}</summary><p dangerouslySetInnerHTML={{ __html: rich(rest.join('\n')) }} /></details>
            })}
          </div>
        </section>
      )}

      <div className="cta-band"><div className="wrap">
        <div className="cta-card">
          <div><h2>Sẵn sàng nạp firmware đầu tiên?</h2><p>Chọn mạch, cắm cáp, bấm một nút. Mọi bước đều có hướng dẫn.</p></div>
          <div className="cta">
            <Link className="btn btn-primary btn-lg" href="/firmware"><Icon name="bolt" /> Mở trình nạp</Link>
            <Link className="btn btn-ghost btn-lg" href="/huong-dan/nap-firmware">Xem hướng dẫn</Link>
          </div>
        </div>
      </div></div>
    </main>
  )
}
