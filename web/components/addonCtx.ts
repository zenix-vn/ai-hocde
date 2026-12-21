'use client'

import { createContext, useContext } from 'react'

/** Phụ kiện mua kèm đang được tick ở trang sản phẩm — nút "Thêm vào giỏ" chính thêm luôn các món này. */
export interface AddonCtx { picked: { id: number; digital: boolean }[]; clear: () => void }
export const AddonContext = createContext<AddonCtx | null>(null)
export const useAddons = () => useContext(AddonContext)
