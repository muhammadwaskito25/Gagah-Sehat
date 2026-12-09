'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const ITEMS = [
  { href: '/admin', label: 'Ringkasan' },
  { href: '/admin/booking', label: 'Booking' },
  { href: '/admin/paket', label: 'Paket & ruangan' },
  { href: '/admin/promo', label: 'Promo' },
  { href: '/admin/pengaturan', label: 'Pengaturan' },
  { href: '/admin/staf', label: 'Staf' },
]

export default function AdminNav() {
  const path = usePathname()
  return (
    <nav aria-label="Menu admin" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0">
      {ITEMS.map((i) => {
        const active = i.href === '/admin' ? path === '/admin' : path.startsWith(i.href)
        return (
          <Link key={i.href} href={i.href} aria-current={active ? 'page' : undefined} className={`shrink-0 rounded-full px-4 py-2.5 text-sm font-bold lg:rounded-xl ${active ? 'bg-ink text-white' : 'hover:bg-ink-100'}`}>
            {i.label}
          </Link>
        )
      })}
      <Link href="/kasir" className="shrink-0 rounded-full px-4 py-2.5 text-sm font-bold hover:bg-ink-100 lg:hidden">Kasir</Link>
    </nav>
  )
}
