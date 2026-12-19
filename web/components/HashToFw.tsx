'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

/** Link cũ /mach/<mạch>#<firmware> → ?fw=<firmware> (chọn đúng biến thể). */
export default function HashToFw({ slugs }: { slugs: string[] }) {
  const router = useRouter()
  useEffect(() => {
    const h = decodeURIComponent(location.hash.slice(1))
    if (h && slugs.includes(h)) router.replace(`${location.pathname}?fw=${encodeURIComponent(h)}`, { scroll: false })
  }, [slugs, router])
  return null
}
