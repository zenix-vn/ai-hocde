import type { Metadata } from 'next'
import Shell from '@/components/admin/Shell'
import '../globals.css'
import './admin.css'

export const metadata: Metadata = { title: { absolute: 'Quản trị · ai.hocde.vn' }, robots: { index: false, follow: false } }

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm"><Shell>{children}</Shell></div>
}
