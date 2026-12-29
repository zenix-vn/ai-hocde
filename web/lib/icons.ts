import { embedVideos } from './video'
// Bộ icon riêng của AI Học Dễ — thiết kế đồng bộ, không dùng emoji.
//
// Quy tắc thiết kế (mọi icon đều theo):
//   · Lưới 24 × 24, lề an toàn 2 px, nét 1.75 px, đầu nét và góc nối tròn (round).
//   · Hộp / thân thiết bị bo góc 2.5 px; chi tiết bên trong bo 1 px.
//   · "Chân mạch": các chấm tròn đặc r = .9 dùng làm điểm nhấn điện tử (chân chip, đèn, nút) — dấu hiệu nhận diện của bộ icon.
//   · Một icon chỉ có một ý chính, không quá 4 nét con.
// Icon vẽ bằng stroke="currentColor" nên đổi màu theo chữ; kích thước theo font (1em) hoặc theo prop.

const dot = (x: number, y: number, r = 0.9) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor" stroke="none"/>`

export const ICONS: Record<string, string> = {
  // — phần cứng —
  chip: `<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/><rect x="10" y="10" width="4" height="4" rx="1"/><path d="M9.5 3v3.5M14.5 3v3.5M9.5 17.5V21M14.5 17.5V21M3 9.5h3.5M3 14.5h3.5M17.5 9.5H21M17.5 14.5H21"/>`,
  board: `<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><rect x="13.5" y="9" width="4.5" height="4.5" rx="1"/><path d="M6.5 9.5h3.5"/>${dot(7, 14.5)}${dot(10, 14.5)}`,
  display: `<rect x="3" y="4" width="18" height="12.5" rx="2.5"/><path d="M9 20.5h6M12 16.5v4"/>`,
  touch: `<path d="M9 12.5V6a1.8 1.8 0 013.6 0v5.5"/><path d="M12.6 10.5a1.8 1.8 0 013.6 0v1.5a1.8 1.8 0 013.4.8V16c0 3.3-2.5 5.5-5.6 5.5h-1.3a5 5 0 01-4-2L5.3 15a1.7 1.7 0 012.7-2l1 1.2"/>`,
  usb: `<rect x="8.2" y="3" width="7.6" height="11" rx="3.8"/><path d="M12 6.2v4.2M12 14v7"/>`,
  'sd-card': `<path d="M7 3h7.5L19 7.5V19a2 2 0 01-2 2H7a2 2 0 01-2-2V5a2 2 0 012-2z"/><path d="M9 7v3M12 7v3M15 8v2"/>${dot(12, 16)}`,
  speaker: `<path d="M4 9.8v4.4h3.6l4.4 3.8V6L7.6 9.8H4z"/><path d="M15.4 9.2a4 4 0 010 5.6M18 6.6a8 8 0 010 10.8"/>`,
  mic: `<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0013 0M12 18v3M9 21h6"/>`,
  wifi: `<path d="M2.8 9.2a13.5 13.5 0 0118.4 0M5.9 12.6a9 9 0 0112.2 0M9 16a4.6 4.6 0 016 0"/>${dot(12, 19.2, 1.1)}`,
  bluetooth: `<path d="M7 7.5l10 9-5 4.5V3l5 4.5-10 9"/>`,
  phone: `<rect x="6.5" y="2.5" width="11" height="19" rx="2.8"/><path d="M10.5 18.5h3"/>`,
  robot: `<rect x="4.5" y="8" width="15" height="11" rx="3.5"/><path d="M12 8V5"/><circle cx="12" cy="3.8" r="1.2"/><path d="M2.5 12.5v3M21.5 12.5v3"/>${dot(9, 13.5)}${dot(15, 13.5)}`,
  gamepad: `<path d="M7.5 8h9a4.5 4.5 0 014.4 3.6l.7 3.6a2.4 2.4 0 01-4 2.2L15 15.5H9l-2.6 1.9a2.4 2.4 0 01-4-2.2l.7-3.6A4.5 4.5 0 017.5 8z"/><path d="M8 11v3M6.5 12.5h3"/>${dot(15.5, 12)}${dot(17.5, 14)}`,
  terminal: `<rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M7.5 10l3 2.2-3 2.2M13 15h3.5"/>`,

  // — chức năng firmware —
  clock: `<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>`,
  calendar: `<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>${dot(8.5, 14.2)}${dot(12, 14.2)}${dot(15.5, 14.2)}`,
  cloud: `<path d="M7.5 18.5a4.2 4.2 0 01-.6-8.4 5.8 5.8 0 0111.1 1.2 3.7 3.7 0 01-.6 7.2H7.5z"/>`,
  route: `<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18h6.3a3.5 3.5 0 000-7H9.5a3.5 3.5 0 010-7h6.3"/>`,
  navigate: `<path d="M12 3l7 17.5-7-4.2-7 4.2L12 3z"/>`,
  pin: `<path d="M12 21s7-6 7-11.5a7 7 0 10-14 0C5 15 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>`,
  sparkle: `<path d="M11 3.5l1.9 5.6 5.6 1.9-5.6 1.9-1.9 5.6-1.9-5.6-5.6-1.9 5.6-1.9L11 3.5z"/><path d="M19 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8z"/>`,
  book: `<path d="M12 6.5C10.4 5 8 4.4 4 4.4v13c4 0 6.4.6 8 2.1 1.6-1.5 4-2.1 8-2.1v-13c-4 0-6.4.6-8 2.1z"/><path d="M12 6.5v13"/>`,

  // — thao tác —
  bolt: `<path d="M13.2 2.8L5 13.4h6l-.8 7.8L19 10.4h-6.2l.4-7.6z"/>`,
  download: `<path d="M12 4v11M7.5 11l4.5 4.5 4.5-4.5M4.5 20h15"/>`,
  upload: `<path d="M12 16V5M7.5 9L12 4.5 16.5 9M4.5 20h15"/>`,
  shuffle: `<path d="M3 7h3.5c1.6 0 3 .8 3.9 2.1l3.2 5.8c.9 1.3 2.3 2.1 3.9 2.1H21M3 17h3.5c1.6 0 3-.8 3.9-2.1M13.6 9.1C14.5 7.8 15.9 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/>`,
  refresh: `<path d="M19.8 11A8 8 0 006 7.2L4.5 9M4.5 4.5V9H9M4.2 13A8 8 0 0018 16.8l1.5-1.8M19.5 19.5V15H15"/>`,
  copy: `<rect x="8.5" y="8.5" width="12" height="12" rx="2.5"/><path d="M5.5 15.5H5a1.5 1.5 0 01-1.5-1.5V5A1.5 1.5 0 015 3.5h9A1.5 1.5 0 0115.5 5v.5"/>`,
  trash: `<path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12a1.8 1.8 0 001.8 1.7h5.8a1.8 1.8 0 001.8-1.7L17.5 7"/>`,
  search: `<circle cx="11" cy="11" r="6.5"/><path d="M15.8 15.8L20.5 20.5"/>`,
  menu: `<path d="M4 7h16M4 12h16M4 17h16"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`,
  chat: `<path d="M4.5 6.5a2.5 2.5 0 012.5-2.5h10a2.5 2.5 0 012.5 2.5v7a2.5 2.5 0 01-2.5 2.5H10l-4.2 3.6V16h-.3a1 1 0 01-1-1V6.5z"/>${dot(9, 10)}${dot(12, 10)}${dot(15, 10)}`,
  send: `<path d="M4.5 12L20 4.5 15.5 20l-3.2-6.3L4.5 12z"/><path d="M12.3 13.7L20 4.5"/>`,
  messenger: `<path d="M12 3.5c-4.8 0-8.5 3.5-8.5 8 0 2.5 1.1 4.7 3 6.2v3l2.8-1.6c.9.3 1.8.4 2.7.4 4.8 0 8.5-3.5 8.5-8s-3.7-8-8.5-8z"/><path d="M7.8 13.6l2.9-3.1 2 1.9 3.5-3.1-2.9 3.1-2-1.9-3.5 3.1z" fill="currentColor"/>`,
  stop: `<rect x="6.5" y="6.5" width="11" height="11" rx="2.5"/>`,
  plus: `<path d="M12 5v14M5 12h14"/>`,
  minus: `<path d="M5 12h14"/>`,
  home: `<path d="M4 11l8-7 8 7M6 9.5V20h12V9.5M10 20v-5.5h4V20"/>`,
  sun: `<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>`,
  moon: `<path d="M20 14.5A8.5 8.5 0 119.5 4a6.8 6.8 0 0010.5 10.5z"/>`,
  layers: `<path d="M12 3.5l8.5 4.3L12 12 3.5 7.8 12 3.5z"/><path d="M3.5 12L12 16.3 20.5 12M3.5 16.2l8.5 4.3 8.5-4.3"/>`,
  globe: `<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 2.8 2.8 15.2 0 18M12 3c-2.8 2.8-2.8 15.2 0 18"/>`,

  // — mũi tên, trạng thái —
  'arrow-right': `<path d="M5 12h14M13.5 6.5L19 12l-5.5 5.5"/>`,
  'arrow-left': `<path d="M19 12H5M10.5 6.5L5 12l5.5 5.5"/>`,
  'chevron-down': `<path d="M6 9.5l6 6 6-6"/>`,
  'chevron-right': `<path d="M9.5 6l6 6-6 6"/>`,
  external: `<path d="M14 4h6v6M20 4l-9 9M18 14v4.5a1.5 1.5 0 01-1.5 1.5h-11A1.5 1.5 0 014 18.5v-11A1.5 1.5 0 015.5 6H10"/>`,
  check: `<path d="M5 12.5l4.5 4.5L19 7.5"/>`,
  'check-circle': `<circle cx="12" cy="12" r="9"/><path d="M8 12.3l2.8 2.8L16 9.5"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5"/>${dot(12, 7.8, 1)}`,
  alert: `<path d="M12 3.5l9.5 16.5h-19L12 3.5z"/><path d="M12 10v4.5"/>${dot(12, 17.4, 1)}`,
  help: `<circle cx="12" cy="12" r="9"/><path d="M9.6 9.6a2.5 2.5 0 114 2c-.9.6-1.6 1.1-1.6 2.3"/>${dot(12, 16.8, 1)}`,
  shield: `<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z"/><path d="M8.5 12.2l2.5 2.5 4.5-4.7"/>`,
  lock: `<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>${dot(12, 15.5, 1)}`,
  play: `<path d="M8 5.5v13l11-6.5-11-6.5z"/>`,
  video: `<rect x="3" y="5.5" width="18" height="13" rx="3"/><path d="M10.5 9.5v5l4.3-2.5-4.3-2.5z"/>`,

  // — cửa hàng —
  cart: `<path d="M3 4h2.5l2.2 11h10.2l2-8H6.2"/><circle cx="9.5" cy="19.2" r="1.4"/><circle cx="16.8" cy="19.2" r="1.4"/>`,
  cube: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>${dot(8, 14.6)}`,
  tag: `<path d="M3.5 12.2V4.5a1 1 0 011-1h7.7l8.3 8.3a1.5 1.5 0 010 2.1l-6.6 6.6a1.5 1.5 0 01-2.1 0L3.5 12.2z"/>${dot(8, 8, 1.2)}`,
  gift: `<path d="M4 11h16v9a1 1 0 01-1 1H5a1 1 0 01-1-1v-9zM3 7.5h18V11H3zM12 7.5V21"/><path d="M12 7.5H8.6a2.3 2.3 0 110-4.6c2.4 0 3.4 4.6 3.4 4.6zM12 7.5h3.4a2.3 2.3 0 100-4.6c-2.4 0-3.4 4.6-3.4 4.6z"/>`,
  box: `<path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2L12 3z"/><path d="M4 7.2l8 4.3 8-4.3M12 11.5V21"/>`,
  truck: `<path d="M3 6.5h11v10H3zM14 9.5h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>`,
  qr: `<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><path d="M14 14h2.5v2.5H14zM18.5 14v.01M14 19v.01M17 19h3.5v1.5M20.5 17v.01"/>`,
  receipt: `<path d="M6.5 3h11v18l-2.2-1.6L13 21l-2-1.6L8.7 21l-2.2-1.6V3z"/><path d="M9.5 8h5M9.5 12h5"/>`,
  banknote: `<rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/>${dot(6.5, 12)}${dot(17.5, 12)}`,
  users: `<circle cx="9" cy="8.5" r="3.2"/><path d="M2.8 19.5c.5-3.2 3-5 6.2-5s5.7 1.8 6.2 5"/><circle cx="16.8" cy="9.2" r="2.6"/><path d="M16.4 14.4c2.7.1 4.4 1.7 4.8 4.6"/>`,
  user: `<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c.6-3.6 3.5-5.6 7.5-5.6s6.9 2 7.5 5.6"/>`,
  bell: `<path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 1.5h-15L6 16.5z"/><path d="M10 20.5a2 2 0 004 0"/>`,
}

/** Emoji cũ (còn nằm trong dữ liệu admin đã nhập) → icon của bộ này. Emoji không có trong bảng sẽ bị bỏ. */
const EMOJI: Record<string, string> = {
  '📟': 'board', '🎙': 'mic', '🦉': 'book', '🤖': 'robot', '🖥': 'display', '⏰': 'clock', '🕒': 'clock', '🧭': 'navigate',
  '🔌': 'usb', '📦': 'box', '💾': 'download', '📱': 'phone', '🔄': 'refresh', '🔊': 'speaker', '🛒': 'cart', '⚡': 'bolt',
  '📘': 'book', '📖': 'book', '✅': 'check-circle', '⚠': 'alert', '⌨': 'terminal', '🌐': 'globe', '🪟': 'display', '✓': 'check',
  '↗': 'external', '🎮': 'gamepad', '📡': 'wifi', '🗺': 'route', '📍': 'pin', '☁': 'cloud', '📅': 'calendar', '🎬': 'video',
  '🔒': 'lock', '🚚': 'truck', '💳': 'banknote', '✨': 'sparkle', '📷': 'video', '🧩': 'cube', '🖨': 'cube', '💡': 'sparkle', '🏷': 'tag',
}

export function iconSvg(name: string, cls = 'i', size?: number): string {
  const body = ICONS[name]
  if (!body) return ''
  const sz = size ? ` width="${size}" height="${size}"` : ''
  return `<svg class="${cls}" viewBox="0 0 24 24"${sz} fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`
}

// Một emoji (kèm VS16 / ZWJ) hoặc dấu ✓.
const EMOJI_RE = /\p{Extended_Pictographic}[\uFE0F\u200D\p{Extended_Pictographic}]*|\u2713/gu

const baseOf = (m: string) => [...m.replace(/\uFE0F/g, '')][0] ?? ''

/** Tên icon cho giá trị người dùng nhập: tên icon hoặc emoji cũ. Không khớp → ''. */
export function resolveIcon(v: string | null | undefined): string {
  const s = (v ?? '').trim()
  if (ICONS[s]) return s
  const m = s.match(EMOJI_RE)
  return m ? (EMOJI[baseOf(m[0])] ?? '') : ''
}

/** Bỏ emoji khỏi chuỗi thường. */
export function deemoji(s: string | null | undefined): string {
  return (s ?? '').replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim()
}

/** Tách "emoji + chữ" thành icon (nếu nhận ra) và chữ sạch. */
export function splitLabel(s: string | null | undefined): { icon: string; text: string } {
  const raw = (s ?? '').trim()
  const m = raw.match(EMOJI_RE)
  return { icon: m ? (EMOJI[baseOf(m[0])] ?? '') : '', text: deemoji(raw) }
}

/** HTML do admin nhập: emoji nhận ra → icon SVG cùng bộ, emoji khác → bỏ. */
export function rich(html: string | null | undefined): string {
  return embedVideos(html ?? '').replace(EMOJI_RE, (m) => {
    const n = EMOJI[baseOf(m)]
    return n ? iconSvg(n) : ''
  })
}

/** Nội dung trang do admin viết (HTML): emoji → icon; dấu › trong breadcrumb → mũi tên bằng CSS. */
export function cms(html: string | null | undefined): string {
  return rich(html).replace(/(<div class="crumb">)([\s\S]*?)(<\/div>)/g, (_m, a: string, b: string, c: string) => a + b.replace(/\s*›\s*/g, ' <span class="sep"></span> ') + c)
}
