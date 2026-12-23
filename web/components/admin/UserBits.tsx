'use client'

type U = Record<string, string | number | null>

export function ago(s: unknown) {
  const t = new Date(String(s || '')).getTime()
  if (!t) return '—'
  const sec = (Date.now() - t) / 1000
  if (sec < 120) return 'vừa xong'
  if (sec < 3600) return `${Math.floor(sec / 60)} phút trước`
  if (sec < 86400) return `${Math.floor(sec / 3600)} giờ trước`
  if (sec < 86400 * 30) return `${Math.floor(sec / 86400)} ngày trước`
  return new Date(t).toLocaleDateString('vi-VN')
}

export function Ava({ u, size = 36 }: { u: U; size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (u.picture) return <img className="us-ava" src={String(u.picture)} alt="" width={size} height={size} referrerPolicy="no-referrer" />
  return <span className="us-ava" style={{ width: size, height: size }}>{String(u.name || u.email || '?').trim().charAt(0).toUpperCase()}</span>
}

