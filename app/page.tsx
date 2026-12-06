import Link from 'next/link'
import TodaySlots from '@/components/customer/TodaySlots'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { IconArrow, IconChat, featureIcon } from '@/components/icons'
import { getPublicInfo, slotsFor } from '@/lib/server/booking'
import { getStore } from '@/lib/server/store'
import { isClosedDay } from '@/lib/slots'
import { waLink } from '@/lib/format'

export const dynamic = 'force-dynamic'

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

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} />

      <main className="flex-1">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-12 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:pt-14">
          <div>
            <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Satu ruang, tinggal main.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-700 sm:text-xl">
              {settings.tagline || 'Private space dengan TV, PS5, karaoke, dan board games. Pilih jam, datang, langsung seru.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/booking" className="btn-primary">Pilih jam main <IconArrow size={18} /></Link>
              {settings.whatsapp && (
                <a href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-soft">
                  <IconChat size={18} /> Tanya dulu
                </a>
              )}
            </div>
            <ul className="mt-8 flex flex-wrap gap-2">
              {room.features.map((f) => {
                const Icon = featureIcon(f)
                return (
                  <li key={f} className="flex items-center gap-2 rounded-full border border-ink-200 bg-white px-3.5 py-1.5 text-sm font-bold">
                    <Icon size={16} className="text-grape" /> {f}
                  </li>
                )
              })}
            </ul>
          </div>
          <TodaySlots slots={slots} packageId={quick.id} packageName={quick.name} durationMins={quick.duration_mins} today={today} closedToday={closedToday} />
        </section>

        <section className="mx-auto max-w-6xl px-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:grid-rows-2">
            <Photo src="/images/room-1.jpg" alt={`Ruang ${room.name} dengan TV besar dan sofa`} className="col-span-2 aspect-[16/10] sm:row-span-2 sm:aspect-auto sm:min-h-[420px]" />
            <Photo src="/images/console.jpg" alt="Konsol PS5 dan stik" className="aspect-[4/3] sm:aspect-[16/10]" />
            <Photo src="/images/karaoke.jpg" alt="Mikrofon karaoke dan board games" className="aspect-[4/3] sm:aspect-[16/10]" />
          </div>
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  )
}

/** Foto: ganti file di public/images dengan fotomu sendiri (nama file sama), tidak perlu ubah kode. */
function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`overflow-hidden rounded-chunk bg-ink-100 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="h-full w-full object-cover" />
    </div>
  )
}
