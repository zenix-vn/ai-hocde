import Link from 'next/link'
import type { Metadata } from 'next'
import { getSite } from '@/lib/api'
import { ABOUT_URL, BRAND, authorOf, orgRef, siteDesc, viDate } from '@/lib/brand'
import { abs, sellerOf } from '@/lib/seller'
import Crumb from '@/components/Crumb'
import { ContactButtons } from '@/components/Seller'

export async function generateMetadata(): Promise<Metadata> {
  const s = (await getSite())?.settings
  return { title: 'Giới thiệu', description: `${BRAND} (ai.hocde.vn): ${siteDesc(s)} Ai phụ trách, cách biên soạn bài và cách liên hệ.`, alternates: { canonical: ABOUT_URL } }
}

export default async function About() {
  const s = (await getSite())?.settings ?? {}
  const x = sellerOf(s)
  const person = s.about_person?.trim(), bio = s.about_person_bio?.trim(), review = s.about_review?.trim()
  const photo = /^(\/uploads\/|https:\/\/)/.test(s.about_person_photo ?? '') ? s.about_person_photo : ''
  const updated = viDate(s.about_updated_at)
  const ld = {
    '@context': 'https://schema.org', '@type': 'AboutPage', name: `Giới thiệu ${BRAND}`, url: abs(ABOUT_URL), inLanguage: 'vi',
    dateModified: s.about_updated_at || undefined, about: orgRef,
    mainEntity: person ? { ...authorOf(s).ld, description: bio || undefined, image: photo ? abs(photo) : undefined, worksFor: orgRef } : undefined,
  }
  return (
    <main id="main" className="kb-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <div className="page-head">
        <div className="wrap">
          <Crumb items={[{ label: 'Trang chủ', href: '/' }, { label: 'Giới thiệu' }]} />
          <h1>Giới thiệu <span>{BRAND}</span></h1>
          <p className="lead">{siteDesc(s)}</p>
          {updated && <div className="meta kb-meta"><span>Cập nhật {updated}</span></div>}
        </div>
      </div>
      <section className="tight">
        <div className="wrap prose kb-prose">
          <p><strong>{BRAND} (ai.hocde.vn)</strong> là website tiếng Việt giúp người mới tự làm thiết bị STEM, IoT và AI bằng mạch ESP32. Site có hướng dẫn từng bước, công thức build, công cụ nạp firmware ngay trên trình duyệt và cửa hàng mạch, linh kiện, bộ kit. {BRAND} là một dự án của <a href="https://hocde.vn">hocde.vn</a>.</p>

          <h2 id="lam-duoc-gi">Bạn làm được gì ở đây</h2>
          <ul>
            <li><Link href="/firmware">Nạp firmware ESP32</Link> không cần cài phần mềm, dùng Chrome trên máy tính hoặc điện thoại (Android, iPhone cổng USB-C).</li>
            <li><Link href="/kien-thuc">Học về mạch, màn hình, cảm biến, âm thanh, nguồn</Link> qua các bài viết cho người mới.</li>
            <li><Link href="/tu-build">Làm theo công thức build</Link> như đồng hồ để bàn, trạm thời tiết mini, trợ lý AI XiaoZhi.</li>
          </ul>

          <h2 id="nguoi-phu-trach">Người phụ trách</h2>
          {person ? <>
            <p><strong>{person}</strong> phụ trách nội dung của {BRAND}.</p>
            {bio && bio.split(/\n+/).map((t, i) => <p key={i}>{t}</p>)}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photo && <img src={photo} alt={`${person}, người phụ trách ${BRAND}`} loading="lazy" style={{ maxWidth: 480, width: '100%', borderRadius: 12 }} />}
          </> : <p>{BRAND} chịu trách nhiệm về nội dung đăng trên site. Thông tin liên hệ ở cuối trang này.</p>}

          <h2 id="cach-bien-soan">Cách biên soạn</h2>
          <p>Bài kiến thức được soạn với sự hỗ trợ của AI, có dẫn nguồn ở cuối bài.</p>
          {review && review.split(/\n+/).map((t, i) => <p key={i}>{t}</p>)}
          {x.phone && <p>Thấy chỗ nào sai, bạn báo qua Zalo {x.zalo ? <a href={x.zalo} target="_blank" rel="noopener">{x.phone}</a> : x.phone}.</p>}

          <h2 id="lien-he">Liên hệ</h2>
          <p>{[x.name, x.address].filter(Boolean).join(', ')}.</p>
          <ContactButtons x={x} />
        </div>
      </section>
    </main>
  )
}
