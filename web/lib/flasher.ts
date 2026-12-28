/*
 * Trình nạp firmware một chạm: chọn mạch → Đồng ý → xoá sạch → ghi → khởi động lại mạch.
 * Phần nói chuyện với chip dùng lõi esptool-js có sẵn trong ESP Web Tools tự host (public/esp-web-tools/, xem
 * scripts/vi-esp-web-tools.py → expose). Giao diện: components/Flasher.tsx.
 *
 * Để nạp cả loạt mạch cho nhanh:
 *   - vừa chọn cổng là tải firmware và nhận diện chip ngay, trong lúc khách đọc cảnh báo;
 *   - firmware giữ trong bộ nhớ, mạch sau không tải lại;
 *   - mạch dùng chip cầu USB (CH340, CP2102…) trên máy tính ghi ở 460800; lỗi thì tự làm lại ở 115200.
 */

// ?v= : tệp đã sửa so với bản cũ cùng tên, tránh dùng nhầm bản còn trong bộ nhớ đệm. Tăng khi vá lại tệp.
const DIALOG = '/esp-web-tools/install-dialog-ChRWE6GU.js?v=2'
const USB = '/esp-web-tools/index-rScOpSrP.js'
const SLOW = 115200, FAST = 460800
const ESPRESSIF = 0x303a

/* eslint-disable @typescript-eslint/no-explicit-any */
type Any = any
export type Port = Any

const load = (url: string): Promise<Any> => import(/* webpackIgnore: true */ /* turbopackIgnore: true */ url)
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))

/** Android nạp qua WebUSB (thư viện có sẵn driver CH340/CP210x/FTDI/CDC), máy tính qua Web Serial. */
const viaUsb = () => 'usb' in navigator && (!('serial' in navigator) || /Android/.test(navigator.userAgent))
export const canFlash = () => window.isSecureContext && ('serial' in navigator || 'usb' in navigator)

/** Tải trước phần chọn cổng USB trên Android: hộp chọn phải mở ngay trong cú chạm. */
export const warmUp = () => { if (viaUsb()) load(USB).catch(() => {}) }

/** Mở hộp chọn mạch của trình duyệt. Khách đóng hộp mà không chọn → lỗi tên NotFoundError. */
export async function pickPort(): Promise<Port> {
  if (!viaUsb()) return (navigator as Any).serial.requestPort()
  return (await load(USB)).i.requestUsbSerialPort()
}

/* ---------------- firmware ---------------- */

interface Build { chipFamily: string; serialType?: string; parts: { path: string; offset: number }[] }
export interface Manifest { name: string; version?: string; builds: Build[] }
interface Part { data: Uint8Array; address: number }

const files = new Map<string, Promise<Uint8Array>>()

async function getManifest(url: string): Promise<Manifest> {
  const r = await fetch(url).catch(() => null)
  if (!r?.ok) throw new FlashError('file', `Không tải được thông tin firmware${r ? ` (mã ${r.status})` : ''}. Kiểm tra mạng rồi thử lại.`)
  return r.json()
}

function getFile(url: string, ver: string) {
  const key = `${url}#${ver}`
  let p = files.get(key)
  if (!p) {
    p = (async () => {
      const r = await fetch(url).catch(() => null)
      const b = r?.ok ? await r.arrayBuffer().catch(() => null) : null
      if (!b?.byteLength) throw new FlashError('file', `Không tải được tệp firmware${r && !r.ok ? ` (mã ${r.status})` : ''}. Kiểm tra mạng rồi thử lại.`)
      return new Uint8Array(b)
    })()
    p.catch(() => files.delete(key))
    files.set(key, p)
  }
  return p
}

const getParts = (url: string, m: Manifest, b: Build): Promise<Part[]> => {
  const base = new URL(url, location.href)
  return Promise.all(b.parts.map(async (x) => ({ data: await getFile(new URL(x.path, base).href, m.version ?? ''), address: x.offset })))
}

/* ---------------- một lượt nạp ---------------- */

export type FlashErrorKind = 'file' | 'busy' | 'connect' | 'chip' | 'lost' | 'write'
export class FlashError extends Error {
  constructor(public kind: FlashErrorKind, msg: string) { super(msg) }
}

export type Progress = { step: 'connect' | 'file' | 'erase' | 'write'; pct?: number }

let closing: Promise<unknown> = Promise.resolve() // lượt trước còn đang nhả cổng

export class Flash {
  manifest: Promise<Manifest>
  /** Xong khi đã nhận diện đúng chip; lỗi thì là FlashError. */
  ready: Promise<string>
  private lib = load(DIALOG)
  private transport: Any = null
  private loader: Any = null
  private parts: Promise<Part[]> | null = null
  private baud: number
  /** Báo lỗi ngay khi cáp bị rút, thay vì đợi lệnh đang chạy hết giờ (lệnh xoá chờ tới 2 phút). */
  readonly gone: Promise<never>
  private unwatch = () => {}

  constructor(readonly port: Port, readonly url: string) {
    const native = port.getInfo?.().usbVendorId === ESPRESSIF // USB nối thẳng chip: tốc độ baud không có tác dụng
    this.baud = native || viaUsb() ? SLOW : FAST
    this.gone = new Promise<never>((_, no) => {
      const bus: EventTarget | undefined = viaUsb() ? (navigator as Any).usb : (navigator as Any).serial
      const on = (e: Any) => {
        if (e.target === port || (e.device && e.device === port._device)) no(new FlashError('lost', 'Mất kết nối với mạch. Cắm lại cáp cho chắc rồi nạp lại từ đầu.'))
      }
      bus?.addEventListener('disconnect', on)
      this.unwatch = () => bus?.removeEventListener('disconnect', on)
    })
    this.gone.catch(() => {})
    this.manifest = getManifest(url)
    this.manifest.then((m) => { if (m.builds.length === 1) getParts(url, m, m.builds[0]).catch(() => {}) }, () => {})
    this.ready = this.connect()
    this.ready.catch(() => {})
  }

  private async connect(): Promise<string> {
    await closing
    const [{ Transport, ESPLoader }, m] = await Promise.all([
      this.lib.catch(() => { throw new FlashError('file', 'Không tải được trình nạp. Kiểm tra mạng rồi tải lại trang.') }), this.manifest])
    this.transport = new Transport(this.port)
    this.loader = new ESPLoader({ transport: this.transport, baudrate: this.baud, romBaudrate: SLOW, enableTracing: false })
    try { await this.loader.main() } catch (e) {
      console.error(e)
      const opened = this.transport.baudrate > 0 // chỉ có giá trị sau khi mở được cổng
      await this.release()
      if (!opened) throw new FlashError('busy', 'Không mở được cổng. Hãy đóng chương trình đang dùng mạch (Arduino IDE, Serial Monitor, tab khác), hoặc rút cáp cắm lại.')
      throw new FlashError('connect', 'Mạch không trả lời. Giữ nút BOOT trên mạch, bấm rồi thả RST (hoặc rút cáp cắm lại), thả BOOT rồi thử lại.')
    }
    const chip: string = this.loader.chip.CHIP_NAME
    const { usbVendorId: v, usbProductId: p } = this.port.getInfo?.() ?? {}
    const type = v === ESPRESSIF && [2, 3, 0x1001, 0x1002, 0x1003].includes(p) ? 'cdc' : 'uart'
    const b = m.builds.find((x) => x.chipFamily === chip && x.serialType === type) ?? m.builds.find((x) => x.chipFamily === chip && !x.serialType)
    if (!b) {
      await this.reset()
      throw new FlashError('chip', `Mạch này dùng chip ${chip}, còn firmware dành cho ${[...new Set(m.builds.map((x) => x.chipFamily))].join(', ')}. Mạch chưa bị thay đổi gì. Hãy chọn đúng firmware cho loại mạch của bạn.`)
    }
    this.parts = getParts(this.url, m, b)
    this.parts.catch(() => {})
    return chip
  }

  /** Xoá sạch rồi ghi. Chỉ gọi sau khi khách bấm Đồng ý. */
  async run(on: (p: Progress) => void) {
    const { gone } = this
    let lock: Any = null
    try {
      on({ step: 'connect' })
      await Promise.race([this.ready, gone])
      lock = await (navigator as Any).wakeLock?.request('screen').catch(() => null) // điện thoại tắt màn hình là đứt lượt nạp
      try { await Promise.race([this.write(on), gone]) } catch (e) {
        if (e instanceof FlashError || this.baud === SLOW) throw e
        console.warn('Nạp lại ở tốc độ thấp', e)
        this.baud = SLOW
        on({ step: 'connect' })
        await this.release()
        this.ready = this.connect()
        await Promise.race([this.ready, gone])
        await Promise.race([this.write(on), gone])
      }
      await this.reset()
    } catch (e) {
      await this.reset()
      if (e instanceof FlashError) throw e
      console.error(e)
      throw new FlashError('write', `Ghi chưa xong (${(e as Error).message || e}). Thử cáp khác hoặc cổng USB khác rồi nạp lại.`)
    } finally {
      lock?.release().catch(() => {})
    }
  }

  private async write(on: (p: Progress) => void) {
    on({ step: 'file' })
    const parts = await this.parts! // có đủ tệp mới xoá mạch
    on({ step: 'erase' })
    await this.loader.eraseFlash()
    on({ step: 'write', pct: 0 })
    const total = parts.reduce((n, x) => n + x.data.length, 0)
    const before = parts.map((_, i) => parts.slice(0, i).reduce((n, x) => n + x.data.length, 0))
    await this.loader.writeFlash({
      fileArray: parts, flashSize: 'keep', flashMode: 'keep', flashFreq: 'keep', eraseAll: false, compress: true,
      reportProgress: (i: number, done: number, all: number) => on({ step: 'write', pct: Math.floor(((before[i] + (done / all) * parts[i].data.length) / total) * 100) }),
    })
  }

  /** Khởi động lại mạch rồi nhả cổng. */
  private async reset() {
    this.unwatch() // mạch khởi động lại có thể tự ngắt USB một nhịp, không phải lỗi
    const { transport, loader } = this
    if (!transport) return
    await Promise.race([this.lib.then((l) => l.resetBoard(transport, loader)).catch(() => {}), wait(3000)])
    await this.release()
  }

  private async release() {
    const t = this.transport
    this.transport = null
    if (t) await Promise.race([t.disconnect().catch(() => {}), wait(2000)])
  }

  /** Khách huỷ trước khi nạp: trả mạch về chạy bình thường. */
  cancel() { closing = this.ready.then(() => this.reset(), () => this.unwatch()) }
}

/** Hộp thoại gốc của ESP Web Tools: cài Wi-Fi (Improv) và xem nhật ký của mạch vừa nạp. */
export async function openConsole(port: Port, manifest: string) {
  await load(DIALOG)
  await port.open({ baudRate: SLOW, bufferSize: 8192 })
  const d = document.createElement('ewt-install-dialog') as Any
  d.port = port
  d.manifestPath = manifest
  d.addEventListener('closed', () => port.close().catch(() => {}), { once: true })
  document.body.appendChild(d)
}
