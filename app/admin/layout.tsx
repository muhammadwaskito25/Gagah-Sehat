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
      <aside className="border-b border-ink-200 bg-white lg:sticky lg:top-0 lg:h-screen lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-4 lg:py-6">
          <LogoMark size={34} label={settings.brand_name} />
          <p className="min-w-0 truncate border-l border-ink-200 pl-3 text-xs font-semibold text-ink-500">Admin · {s.name}</p>
          <form action={logoutAction} className="ml-auto lg:hidden"><button className="btn-ghost !px-3 !py-2 text-danger" aria-label="Keluar"><IconLogout size={18} /> Keluar</button></form>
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
