export const STATUS_LABEL: Record<string, string> = { new: 'Chờ xác nhận', confirmed: 'Đã xác nhận', shipping: 'Đang giao', done: 'Hoàn tất', cancelled: 'Đã huỷ' }

/** Bước kế tiếp của đơn: chờ xác nhận → đã xác nhận → đang giao → hoàn tất (đơn chỉ có firmware bỏ qua “đang giao”). '' = hết bước. */
export const nextStatus = (status: string, physical: boolean): string =>
  status === 'new' ? 'confirmed' : status === 'confirmed' ? (physical ? 'shipping' : 'done') : status === 'shipping' ? 'done' : ''

