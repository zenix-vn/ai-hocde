'use client'
import { createContext, useContext } from 'react'
import type { Seller } from '@/lib/seller'

// Thông tin người bán cho các trang client (giỏ hàng, thanh toán). Layout (site) nạp từ /api/site.
const Ctx = createContext<Seller | null>(null)
export const SellerProvider = ({ value, children }: { value: Seller; children: React.ReactNode }) => <Ctx.Provider value={value}>{children}</Ctx.Provider>
export const useSeller = () => useContext(Ctx)
