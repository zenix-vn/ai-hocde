import type { NextConfig } from 'next'

// Go Fiber API (cùng máy). Trình duyệt chỉ nói chuyện với Next; /api, /firmware/<slug>/…, /uploads được chuyển tiếp sang Go,
// nên cookie quản trị cùng origin và URL firmware/OTA cũ vẫn dùng nguyên (thiết bị đã phát hành không phải nạp lại).
const API = process.env.API_URL ?? 'http://127.0.0.1:8080'

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Chờ Go tối đa 5 phút khi chuyển tiếp /api (mặc định 30 s): duyệt hàng Taobao tải nhiều ảnh, AI chậm…
  experimental: { proxyTimeout: 300_000 },
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      { source: '/firmware/:slug/:rest+', destination: `${API}/firmware/:slug/:rest+` },
      { source: '/:key([0-9a-zA-Z_-]{32}).txt', destination: `${API}/api/indexnow/:key` }, // tệp xác minh IndexNow (server/seo.go)
      { source: '/uploads/:file+', destination: `${API}/uploads/:file+` },
    ]
  },
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ] },
      { source: '/admin/:path*', headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ] },
    ]
  },
}
export default config
