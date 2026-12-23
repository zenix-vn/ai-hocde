/*
 * Video YouTube dùng chung (trang sản phẩm, firmware, bài viết, admin).
 * Server lưu link về dạng chuẩn https://youtu.be/<id>; ở đây vẫn nhận mọi dạng link để xem trước khi lưu.
 */

const ID = /^[A-Za-z0-9_-]{11}$/

/** Mã video từ link YouTube (watch?v=, youtu.be/, shorts/, embed/, live/) hoặc mã 11 ký tự; '' nếu không phải. */
export function ytId(s: unknown): string {
  const t = String(s ?? '').trim()
  if (!t) return ''
  if (ID.test(t)) return t
  let u: URL
  try { u = new URL(t.includes('://') ? t : `https://${t}`) } catch { return '' }
  const h = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '')
  let id = ''
  if (h === 'youtu.be') id = u.pathname.split('/')[1] ?? ''
  else if (h === 'youtube.com' || h === 'music.youtube.com' || h === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') ?? ''
    const p = u.pathname.split('/').filter(Boolean)
    if (!id && p.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(p[0])) id = p[1]
  }
  return ID.test(id) ? id : ''
}

export const ytThumb = (id: string, hq = true) => `https://i.ytimg.com/vi/${id}/${hq ? 'hqdefault' : 'mqdefault'}.jpg`
export const ytWatch = (id: string) => `https://www.youtube.com/watch?v=${id}`

/** Một mục trong khung ảnh/video: ảnh (u = URL) hoặc video (id = mã YouTube). */
export type Media = { k: 'img'; u: string } | { k: 'yt'; id: string; u: string }

export const lines = (s: unknown) => String(s ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean)

/** Danh sách ảnh/video (mỗi dòng một mục) → Media[]; link YouTube thành video, còn lại là ảnh. */
export function toMedia(list: string[]): Media[] {
  const seen = new Set<string>()
  const out: Media[] = []
  for (const u of list) {
    if (!u || seen.has(u)) continue
    seen.add(u)
    const id = ytId(u)
    out.push(id ? { k: 'yt', id, u } : { k: 'img', u })
  }
  return out
}

/**
 * Ảnh + video của sản phẩm theo thứ tự hiển thị: video_main = 1 → video đầu tiên đứng ô chính, sau đó ảnh chính,
 * thư viện ảnh, các video còn lại; không thì ảnh trước, video sau cùng.
 */
export function productMedia(p: { image?: unknown; gallery?: unknown; videos?: unknown; video_main?: unknown }, extraImages: string[] = []): Media[] {
  const imgs = toMedia([String(p.image ?? ''), ...lines(p.gallery), ...extraImages].filter((u) => u && !ytId(u)))
  const vids = toMedia(lines(p.videos)).filter((m) => m.k === 'yt')
  return Number(p.video_main) === 1 && vids.length ? [vids[0], ...imgs, ...vids.slice(1)] : [...imgs, ...vids]
}

/** HTML khung video (chưa tải iframe): YtLite (components/YtLite.tsx) thay bằng iframe khi bấm. */
export function ytLiteHtml(id: string, title = ''): string {
  const t = title.replace(/[<>&"]/g, '')
  return `<div class="video yt-lite" data-yt="${id}" data-ev="video" data-ev-l="${id}" role="button" tabindex="0" aria-label="${t ? `Phát video: ${t}` : 'Phát video'}">`
    + `<img loading="lazy" alt="${t ? `Video: ${t}` : 'Video YouTube'}" src="${ytThumb(id)}"><div class="play"><span><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5-11-6.5z"/></svg></span></div></div>`
}

/**
 * Trong nội dung HTML do admin viết: đoạn văn chỉ chứa một link YouTube (dán trơn hoặc thẻ <a>) → khung video.
 * Ví dụ <p>https://youtu.be/abc…</p>, <p><a href="https://www.youtube.com/watch?v=…">…</a></p> hoặc link đứng riêng một dòng.
 */
export function embedVideos(html: string): string {
  return html.replace(/<p>\s*(?:<a\s[^>]*href="([^"]+)"[^>]*>[^<]*<\/a>|(https?:\/\/[^\s<]+))\s*<\/p>/gi, (m, href?: string, bare?: string) => {
    const id = ytId((href || bare || '').replace(/&amp;/g, '&'))
    return id ? ytLiteHtml(id) : m
  }).replace(/^[ \t]*(https?:\/\/(?:www\.|m\.)?(?:youtube\.com|youtu\.be)\/[^\s<]+)[ \t]*$/gim, (m, u: string) => {
    const id = ytId(u.replace(/&amp;/g, '&'))
    return id ? ytLiteHtml(id) : m
  })
}
