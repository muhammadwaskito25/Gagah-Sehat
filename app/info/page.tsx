import Link from 'next/link'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { IconArrow } from '@/components/icons'
import { getPublicInfo } from '@/lib/server/booking'
import { DAY_NAMES } from '@/lib/slots'

export const dynamic = 'force-dynamic'

export default async function InfoPage() {
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, room } = info
  if (!room) return <ComingSoon name={settings.brand_name} whatsapp={settings.whatsapp} />

  const hours = Array.from({ length: 7 }, (_, i) => {
    const d = settings.hours[String(i)]
    return { day: DAY_NAMES[i], text: d && d.open ? `${d.from} – ${d.to}` : 'Tutup' }
  })
  const cancel = settings.cancel_before_mins >= 60 ? `${settings.cancel_before_mins / 60} jam` : `${settings.cancel_before_mins} menit`
  const dot = <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} active="info" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pt-4 sm:pt-8">
        <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Info</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-700">{room.description || `${room.name}, muat sampai ${room.capacity} orang.`}</p>

        <div className="mt-10 grid gap-12 lg:grid-cols-2 lg:gap-16">
          <section>
            <h2 className="font-display text-3xl font-bold tracking-tight">Aturan main</h2>
            <ul className="mt-5 space-y-3 text-ink-700">
              <li className="flex gap-3">{dot}Booking bisa dibuat sampai {settings.max_advance_days} hari ke depan, paling lambat {settings.min_notice_mins} menit sebelum mulai.</li>
              <li className="flex gap-3">{dot}Pembayaran di kasir saat datang, tidak perlu transfer dulu.</li>
              <li className="flex gap-3">{dot}Batal gratis sampai {cancel} sebelum mulai lewat halaman Cek booking.</li>
              <li className="flex gap-3">{dot}Maksimal {Math.min(settings.max_pax, room.capacity)} orang per sesi. Mau tambah waktu? Tanya kasir, selama jam setelahnya masih kosong.</li>
            </ul>
          </section>
          <section>
            <h2 className="font-display text-3xl font-bold tracking-tight">Jam buka</h2>
            <dl className="mt-5 divide-y divide-ink-200 border-y border-ink-200">
              {hours.map((h) => (
                <div key={h.day} className="flex justify-between py-2.5">
                  <dt className="font-semibold">{h.day}</dt>
                  <dd className={h.text === 'Tutup' ? 'text-ink-500' : 'font-medium'}>{h.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>

        <Link href="/booking" className="btn-primary mt-12">Pilih jam main <IconArrow size={18} /></Link>
      </main>
      <SiteFooter settings={settings} />
    </div>
  )
}
