import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/loc/', '/gio-hang', '/thanh-toan', '/don-hang', '/tra-cuu-don-hang', '/tai-khoan'] },
    sitemap: 'https://ai.hocde.vn/sitemap.xml',
    host: 'https://ai.hocde.vn',
  }
}
