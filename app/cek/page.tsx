import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { getPublicInfo } from '@/lib/server/booking'
import CekClient from './CekClient'

export const dynamic = 'force-dynamic'

export default async function CekPage() {
  const { settings } = await getPublicInfo()
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} active="cek" />
      <main className="mx-auto w-full max-w-3xl flex-1 px-5 pb-10 pt-4 sm:pt-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Cek booking</h1>
        <p className="mt-3 text-lg text-ink-700">Masukkan nomor WhatsApp yang dipakai saat booking untuk melihat jadwalmu.</p>
        <CekClient whatsapp={settings.whatsapp} />
      </main>
      <SiteFooter settings={settings} />
    </div>
  )
}
