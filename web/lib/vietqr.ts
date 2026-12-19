// Ảnh VietQR (img.vietqr.io): BIN ngân hàng + số TK + số tiền + nội dung → ảnh QR quét được. Không cần API key.
const BANKS: Record<string, string> = {
  '970436': 'Vietcombank', '970415': 'VietinBank', '970418': 'BIDV', '970405': 'Agribank', '970407': 'Techcombank',
  '970422': 'MB Bank', '970416': 'ACB', '970432': 'VPBank', '970403': 'Sacombank', '970423': 'TPBank',
  '970437': 'HDBank', '970441': 'VIB', '970443': 'SHB', '970431': 'Eximbank', '970426': 'MSB', '970448': 'OCB',
}
export const bankName = (bin: string) => BANKS[bin] ?? `Ngân hàng ${bin}`

export function vietqrUrl(bin: string, account: string, holder: string, amount: number, note: string): string | null {
  if (!bin || !account || amount <= 0) return null
  const p = new URLSearchParams({ amount: String(Math.round(amount)), addInfo: note })
  if (holder) p.set('accountName', holder)
  return `https://img.vietqr.io/image/${bin}-${encodeURIComponent(account)}-compact2.png?${p}`
}
