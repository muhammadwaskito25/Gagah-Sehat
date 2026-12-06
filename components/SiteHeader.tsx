import Link from 'next/link'
import { BrandLink } from '@/components/Brand'

type Active = 'booking' | 'info' | 'cek'

/** Header untuk semua halaman publik. Setiap bagian punya halamannya sendiri, jadi tidak ada satu halaman panjang. */
export default function SiteHeader({ name, active }: { name: string; active?: Active }) {
  const item = (key: Active) =>
    `rounded-full px-3 py-2 hover:bg-ink-100 sm:px-4 ${active === key ? 'bg-ink-100 text-grape-600' : ''}`
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:py-5">
      <BrandLink name={name} />
      <nav className="flex items-center gap-0.5 text-sm font-bold sm:gap-1">
        <Link href="/info" className={item('info')} aria-current={active === 'info' ? 'page' : undefined}>Info</Link>
        <Link href="/cek" className={item('cek')} aria-current={active === 'cek' ? 'page' : undefined}>
          <span className="sm:hidden">Cek</span>
          <span className="hidden sm:inline">Cek booking</span>
        </Link>
        <Link href="/booking" className="btn-primary ml-1 !px-4 !py-2 !text-sm" aria-current={active === 'booking' ? 'page' : undefined}>Pesan</Link>
      </nav>
    </header>
  )
}
