import type { NextConfig } from 'next'

// Go Fiber API (cùng máy). Trình duyệt chỉ nói chuyện với Next; /api, /firmware/<slug>/…, /uploads được chuyển tiếp sang Go,
// nên cookie quản trị cùng origin và URL firmware/OTA cũ vẫn dùng nguyên (thiết bị đã phát hành không phải nạp lại).
const API = process.env.API_URL ?? 'http://127.0.0.1:8080'

// Trang danh sách và bài viết là trang tĩnh (bấm là hiện). Chỉ khi có tham số dưới đây mới chuyển sang bản động ở app/(site)/loc/.
// Thêm tham số lọc mới cho trang nào thì phải khai báo ở đây, không thì trang bỏ qua tham số đó.
const LIVE: Record<string, string[]> = {
  '/cua-hang': ['c', 'q', 'sort', 'mach', 'loai'], '/firmware': ['q'], '/kien-thuc': ['cat', 'level', 'q'], '/linh-kien': ['kind', 'q'], '/hoc-lap-trinh': ['xem'],
  '/kien-thuc/:slug': ['xem'], '/linh-kien/:slug': ['xem'], '/tu-build/:slug': ['xem'], '/hoc-lap-trinh/:slug': ['xem'],
}
const live = Object.entries(LIVE).flatMap(([source, keys]) => keys.map((key) => ({ source, has: [{ type: 'query' as const, key }], destination: `/loc${source}` })))

const config: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Chờ Go tối đa 5 phút khi chuyển tiếp /api (mặc định 30 s): duyệt hàng Taobao tải nhiều ảnh, AI chậm…
  experimental: { proxyTimeout: 300_000 },
  async rewrites() {
    const ctv = '/san-pham/:name(.+)-i.:code(\\d{5,12}).:id(\\d{1,9})' // link sản phẩm kèm mã CTV (lib/ctv-link.ts)
    return { beforeFiles: live, fallback: [], afterFiles: [
      { source: ctv, has: [{ type: 'header', key: 'user-agent', value: '.*(?:facebookexternalhit|Facebot).*' }], destination: '/san-pham/i.:id.:code' },
      { source: ctv, destination: '/san-pham/i.:id' },
      { source: '/api/:path*', destination: `${API}/api/:path*` },
      { source: '/firmware/:slug/:rest+', destination: `${API}/firmware/:slug/:rest+` },
      { source: '/:key([0-9a-zA-Z_-]{32}).txt', destination: `${API}/api/indexnow/:key` }, // tệp xác minh IndexNow (server/seo.go)
      { source: '/uploads/:file+', destination: `${API}/uploads/:file+` },
    ] }
  },
  async headers() {
    return [
      { source: '/:path*', headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ] },
      // Dữ liệu trang khi chuyển trang / router.refresh(): mặc định Next gửi stale-while-revalidate, Chrome sẽ trả bản cũ
      // trong bộ đệm trước → sửa nhanh xong trang luôn chậm một nhịp. Cache ISR ở server và lượt tải trước (prefetch) giữ nguyên.
      { source: '/:path*', has: [{ type: 'header', key: 'rsc' }], missing: [{ type: 'header', key: 'next-router-prefetch' }],
        headers: [{ key: 'Cache-Control', value: 'private, no-cache' }] },
      { source: '/admin/:path*', headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cache-Control', value: 'no-store' },
      ] },
      // Ngăn kéo "Sửa nhanh" ở trang khách nhúng form này; trang ngoài vẫn không nhúng được.
      { source: '/admin/sua-nhanh/:path*', headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }] },
    ]
  },
}
export default config
