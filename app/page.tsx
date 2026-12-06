import Link from 'next/link'
import RoomShowcase, { type RoomToday } from '@/components/customer/RoomShowcase'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { IconArrow } from '@/components/icons'
import { getPublicInfo, slotsFor } from '@/lib/server/booking'
import { getStore } from '@/lib/server/store'
import { packagesForRoom, shortestOf } from '@/lib/rooms'
import { isClosedDay } from '@/lib/slots'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, rooms, packages, today } = info
  if (rooms.length === 0) return <ComingSoon name={settings.brand_name} whatsapp={settings.whatsapp} />

  // Jam kosong hari ini per ruangan, dihitung dengan paket terpendek yang berlaku di ruangan itu.
  const availability: Record<string, RoomToday> = {}
  const closed = isClosedDay(settings, today)
  try {
    const store = await getStore()
    for (const r of rooms) {
      const pkg = shortestOf(packagesForRoom(packages, r.id))!
      const slots = await slotsFor(store, settings, r, pkg, today)
      availability[r.id] = { packageId: pkg.id, closed, times: slots.filter((s) => s.available).map((s) => ({ start_min: s.start_min, label: s.label })) }
    }
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} />

      <main className="flex-1">
        <section className="mx-auto flex min-h-[calc(100svh-5rem)] max-w-3xl flex-col items-center justify-center px-5 pb-8 pt-4 text-center">
          <h1 className="font-display break-words text-7xl font-bold leading-[0.95] tracking-tight [text-wrap:balance] sm:text-8xl lg:text-9xl">
            {headlineLines(settings.headline).map((line, i) => (
              <span key={i} className="block">{line}</span>
            ))}
          </h1>
          <p className="mx-auto mt-6 max-w-xl text-lg text-ink-700 sm:text-xl">
            {settings.tagline || 'Private space dengan TV, PS5, karaoke, dan board games. Pilih jam, datang, langsung seru.'}
          </p>
          <Link href="/booking" className="btn-primary mt-9 !px-12 !py-4 !text-xl">Book <IconArrow size={20} /></Link>
          <a href="#ruangan" className="mt-14 inline-flex flex-col items-center gap-1 text-sm font-semibold text-ink-500 hover:text-ink">
            Lihat ruangan
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="motion-safe:animate-bounce"><path d="m6 9 6 6 6-6" /></svg>
          </a>
        </section>

        <section id="ruangan" className="mx-auto max-w-3xl scroll-mt-4 px-5">
          <h2 className="mb-5 font-display text-3xl font-bold tracking-tight">Pilih ruangan</h2>
          <RoomShowcase rooms={rooms} today={today} availability={availability} />
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  )
}

/** Judul beranda per baris. Enter di Admin = baris baru. Tanpa Enter, "Choose & Play" otomatis jadi "Choose &" lalu "Play". */
function headlineLines(h: string): string[] {
  const t = (h || 'Pilih jam, langsung main.').replace(/\r/g, '').trim()
  const text = t.includes('\n') ? t : t.replace(' & ', ' &\n')
  return text.split('\n').map((l) => l.trim()).filter(Boolean)
}
