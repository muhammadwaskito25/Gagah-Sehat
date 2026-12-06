import Link from 'next/link'
import { logoutAction } from '@/app/actions/staff'
import { LogoMark } from '@/components/Brand'
import { IconLogout } from '@/components/icons'
import { requireStaff } from '@/lib/server/auth'
import { getStore } from '@/lib/server/store'
import AdminNav from './AdminNav'

export const dynamic = 'force-dynamic'

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await requireStaff(['admin'])
  const settings = await (await getStore()).getSettings()
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[240px_1fr]">
      <aside className="border-b-2 border-ink bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r-2">
        <div className="flex items-center gap-3 px-5 py-4 lg:py-6">
          <LogoMark size={36} />
          <div className="leading-tight">
            <p className="font-display text-lg font-extrabold">{settings.brand_name}</p>
            <p className="text-xs font-semibold text-ink-500">Admin · {s.name}</p>
          </div>
        </div>
        <AdminNav />
        <div className="hidden gap-2 px-3 py-4 lg:flex lg:flex-col">
          <Link href="/kasir" className="btn-soft w-full">Buka kasir</Link>
          <Link href="/" className="btn-ghost w-full">Halaman booking</Link>
          <form action={logoutAction}><button className="btn-ghost w-full text-danger"><IconLogout size={18} /> Keluar</button></form>
        </div>
      </aside>
      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">{children}</main>
    </div>
  )
}
