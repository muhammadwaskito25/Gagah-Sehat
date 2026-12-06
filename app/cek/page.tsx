import Link from 'next/link'
import { BrandLink } from '@/components/Brand'
import { getPublicInfo } from '@/lib/server/booking'
import CekClient from './CekClient'

export const dynamic = 'force-dynamic'

export default async function CekPage() {
  const { settings } = await getPublicInfo()
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-5">
        <BrandLink name={settings.brand_name} />
        <Link href="/" className="rounded-full px-4 py-2 text-sm font-bold hover:bg-ink-100">Kembali</Link>
      </header>
      <main className="mx-auto max-w-3xl px-5 pb-20 pt-6">
        <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">Cek booking</h1>
        <p className="mt-3 text-lg text-ink-700">Masukkan nomor WhatsApp yang dipakai saat booking untuk melihat jadwalmu.</p>
        <CekClient whatsapp={settings.whatsapp} />
      </main>
    </div>
  )
}
