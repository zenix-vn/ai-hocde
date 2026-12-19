import type { Metadata } from 'next'
import { Suspense } from 'react'
import Account from '@/components/Account'
import '../../account.css'

export const metadata: Metadata = {
  title: 'Tài khoản của tôi',
  robots: { index: false, follow: false },
}

export default function Page() {
  return <Suspense><Account /></Suspense>
}
