import Link from 'next/link'
import { BrandLink } from '@/components/Brand'

/** Header semua halaman publik: logo di kiri, satu tautan kecil "Cek booking" di kanan. Tombol utama ada di beranda. */
export default function SiteHeader({ name, active }: { name: string; active?: 'cek' }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-4 sm:py-5">
      <BrandLink name={name} />
      <Link
        href="/cek"
        className={`rounded-full px-4 py-2 text-sm font-bold hover:bg-ink-100 ${active === 'cek' ? 'bg-ink-100 text-grape-600' : 'text-ink-700'}`}
        aria-current={active === 'cek' ? 'page' : undefined}
      >
        Cek booking
      </Link>
    </header>
  )
}
