// Tô màu mã Arduino C++ cho trang bài học. Chạy ở server nên không gửi thêm thư viện xuống trình duyệt.

const KW = new Set('if else for while do switch case break continue return new delete class struct enum const static unsigned signed volatile inline true false nullptr sizeof default'.split(' '))
const TYPE = new Set('void int long short char bool float double byte String size_t uint8_t uint16_t uint32_t int8_t int16_t int32_t auto'.split(' '))
const CONST = /^(HIGH|LOW|INPUT|OUTPUT|INPUT_PULLUP|HEX|DEC|WL_[A-Z_]+|WIFI_[A-Z_]+|HTTP_[A-Z]+|SSD1306_[A-Z]+)$/

// Thứ tự quan trọng: chuỗi thô, ghi chú, chuỗi, ký tự, lệnh tiền xử lý, số, tên.
const TOKEN = /(R"(\w*)\([\s\S]*?\)\2")|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(^[ \t]*#\w+)|(\b0x[\da-fA-F]+\b|\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/gm

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const span = (c: string, s: string) => `<span class="${c}">${esc(s)}</span>`

export function highlightCpp(src: string): string {
  let out = '', at = 0
  for (const m of src.matchAll(TOKEN)) {
    out += esc(src.slice(at, m.index))
    at = m.index + m[0].length
    const t = m[0]
    if (m[3]) out += span('c-com', t)
    else if (m[1] || m[4]) out += span('c-str', t)
    else if (m[5]) out += span('c-pre', t)
    else if (m[6]) out += span('c-num', t)
    else if (KW.has(t)) out += span('c-kw', t)
    else if (TYPE.has(t)) out += span('c-type', t)
    else if (CONST.test(t)) out += span('c-num', t)
    else if (/^\s*\(/.test(src.slice(at, at + 4))) out += span('c-fn', t)
    else out += esc(t)
  }
  return out + esc(src.slice(at))
}
