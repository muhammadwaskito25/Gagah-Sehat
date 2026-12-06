import Link from 'next/link'
import PhotoSlider from '@/components/customer/PhotoSlider'
import TodaySlots from '@/components/customer/TodaySlots'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { IconArrow, featureIcon } from '@/components/icons'
import { getPublicInfo, slotsFor } from '@/lib/server/booking'
import { getStore } from '@/lib/server/store'
import { isClosedDay } from '@/lib/slots'
import { durationLabel, rupiah } from '@/lib/format'

export const dynamic = 'force-dynamic'

/** Foto ruangan yang bisa digeser. Tambah foto lain di sini, mis. '/images/foto-2.jpg' (taruh filenya di public/images). */
const ROOM_PHOTOS = ['/images/room-1.jpg']

export default async function HomePage() {
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, room, packages, today } = info
  if (!room || packages.length === 0) return <ComingSoon name={settings.brand_name} whatsapp={settings.whatsapp} />

  // Jam kosong hari ini ditampilkan untuk paket terpendek.
  const quick = [...packages].sort((a, b) => a.duration_mins - b.duration_mins)[0]
  let slots: Awaited<ReturnType<typeof slotsFor>> = []
  try {
    slots = await slotsFor(await getStore(), settings, room, quick, today)
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const closedToday = isClosedDay(settings, today)
  const cheapest = [...packages].sort((a, b) => a.price - b.price)[0]
  const dayHours = settings.hours[String(new Date(`${today}T00:00:00Z`).getUTCDay())]
  const todayText = closedToday || !dayHours || !dayHours.open ? 'Tutup' : `${dayHours.from} – ${dayHours.to}`

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} />

      <main className="flex-1">
        <section className="mx-auto max-w-3xl px-5 pb-10 pt-8 text-center sm:pt-14">
          <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            Satu ruang, tinggal main.
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-ink-700 sm:text-xl">
            {settings.tagline || 'Private space dengan TV, PS5, karaoke, dan board games. Pilih jam, datang, langsung seru.'}
          </p>
          <Link href="/booking" className="btn-primary mt-8 !px-12 !py-4 !text-xl">Book <IconArrow size={20} /></Link>
        </section>

        <section className="mx-auto max-w-md px-5 pb-10 text-left">
          <TodaySlots slots={slots} packageId={quick.id} packageName={quick.name} durationMins={quick.duration_mins} today={today} closedToday={closedToday} />
        </section>

        <section className="mx-auto max-w-5xl px-5" aria-labelledby="ruangan">
          <div className="grid items-start gap-6 lg:grid-cols-2 lg:gap-12">
            <PhotoSlider photos={ROOM_PHOTOS} alt={`Ruang ${room.name} dengan TV besar dan sofa`} />
            <div className="min-w-0">
              <h2 id="ruangan" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{room.name}</h2>
              <p className="mt-2 text-ink-700 sm:text-lg">{room.description || `Satu ruangan tertutup, muat sampai ${room.capacity} orang.`}</p>

              <ul className="mt-5 grid grid-cols-2 gap-2.5">
                {room.features.map((f) => {
                  const Icon = featureIcon(f)
                  return (
                    <li key={f} className="flex items-center gap-2.5 rounded-xl border border-ink-200 bg-white px-3 py-2.5">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-grape-100 text-grape"><Icon size={18} /></span>
                      <span className="min-w-0 text-sm font-bold leading-tight">{f}</span>
                    </li>
                  )
                })}
              </ul>

              <dl className="mt-3 grid grid-cols-3 divide-x divide-ink-200 rounded-xl border border-ink-200 bg-white text-center">
                <div className="px-2 py-3">
                  <dt className="text-xs font-semibold text-ink-500">Kapasitas</dt>
                  <dd className="mt-0.5 text-sm font-bold">{room.capacity} orang</dd>
                </div>
                {cheapest && (
                  <div className="px-2 py-3">
                    <dt className="text-xs font-semibold text-ink-500">Harga mulai</dt>
                    <dd className="mt-0.5 text-sm font-bold">{rupiah(cheapest.price)}<span className="block text-xs font-medium text-ink-500">per {durationLabel(cheapest.duration_mins)}</span></dd>
                  </div>
                )}
                <div className="px-2 py-3">
                  <dt className="text-xs font-semibold text-ink-500">Hari ini</dt>
                  <dd className={`mt-0.5 text-sm font-bold ${todayText === 'Tutup' ? 'text-ink-500' : ''}`}>{todayText}</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  )
}
