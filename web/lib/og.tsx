import { ImageResponse } from 'next/og'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

// Ảnh chia sẻ (og:image) 1200×630 tự vẽ cho bài viết: tiêu đề tiếng Việt, chuyên mục, tên site.
// Font Be Vietnam Pro (SIL OFL, web/assets) — cần đủ dấu tiếng Việt, font mặc định của next/og không có.
export const OG_SIZE = { width: 1200, height: 630 }

const fonts = Promise.all([
  readFile(join(process.cwd(), 'assets/BeVietnamPro-Bold.ttf')),
  readFile(join(process.cwd(), 'assets/BeVietnamPro-Medium.ttf')),
])
const logo = readFile(join(process.cwd(), 'assets/logo-mark.png')).then((b) => `data:image/png;base64,${b.toString('base64')}`)

export async function ogCard({ kicker, title, sub, foot }: { kicker: string; title: string; sub?: string; foot?: string }, maxAge = 86400) {
  const [bold, medium] = await fonts
  const logoSrc = await logo
  const t = title.length > 90 ? `${title.slice(0, 88).trim()}…` : title
  const s = sub && sub.length > 150 ? `${sub.slice(0, 148).trim()}…` : sub
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 72px',
        background: 'radial-gradient(circle at 85% 10%, rgba(34,211,238,.28), transparent 45%), linear-gradient(135deg, #0a0e17 0%, #111827 100%)', color: '#e9edf8', fontFamily: 'BVP' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <img src={logoSrc} width={99} height={80} alt="" />
          <div style={{ display: 'flex', fontSize: 28, fontWeight: 500, color: '#aeb8d4' }}>AI Học Dễ</div>
          <div style={{ display: 'flex', marginLeft: 'auto', padding: '8px 20px', borderRadius: 999, border: '2px solid rgba(34,211,238,.5)', color: '#67e8f9', fontSize: 24, fontWeight: 500 }}>{kicker}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', fontSize: t.length > 60 ? 56 : 66, fontWeight: 700, lineHeight: 1.18, letterSpacing: -1 }}>{t}</div>
          {s && <div style={{ display: 'flex', fontSize: 28, fontWeight: 500, lineHeight: 1.45, color: '#aeb8d4' }}>{s}</div>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 24, color: '#8591b0', fontWeight: 500 }}>
          <span>{foot || 'Kiến thức ESP32 · linh kiện · tự build cho người mới'}</span>
          <span style={{ color: '#22d3ee' }}>ai.hocde.vn</span>
        </div>
      </div>
    ),
    { ...OG_SIZE, headers: { 'Cache-Control': `public, max-age=${maxAge}` }, fonts: [{ name: 'BVP', data: bold, weight: 700, style: 'normal' }, { name: 'BVP', data: medium, weight: 500, style: 'normal' }] },
  )
}
