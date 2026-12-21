'use client'

import { createContext, useContext } from 'react'

/**
 * Món mua kèm đang được tick ở trang sản phẩm — nút "Thêm vào giỏ" chính thêm luôn các món này.
 * `pending`: số món đã tick nhưng chưa chọn phân loại (nút chính chờ chọn xong).
 */
export interface AddonCtx { picked: { id: number; v?: number; digital: boolean }[]; pending: number; clear: () => void }
export const AddonContext = createContext<AddonCtx | null>(null)
export const useAddons = () => useContext(AddonContext)
