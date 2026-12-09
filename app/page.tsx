import Link from 'next/link'
import RoomShowcase, { type RoomToday } from '@/components/customer/RoomShowcase'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { IconArrow } from '@/components/icons'
import { getPublicInfo, slotsFor } from '@/lib/server/booking'
import { getStore } from '@/lib/server/store'
import { packagesForRoom, shortestOf } from '@/lib/rooms'
import { describeDiscount, describeWhen } from '@/lib/promo'
import { isClosedDay } from '@/lib/slots'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, rooms, packages, promos, today } = info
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
        <section className="mx-auto max-w-3xl px-5 pb-12 pt-16 text-center sm:pt-24">
          <h1 className="font-display break-words text-5xl font-bold leading-[1.02] tracking-tight [text-wrap:balance] sm:text-6xl lg:text-7xl">
            {headlineLines(settings.headline).map((line, i) => (
              <span key={i} className="block">{line}</span>
            ))}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-ink-700 sm:text-xl">
            {settings.tagline || 'Private space dengan TV, PS5, karaoke, dan board games. Pilih jam, datang, langsung seru.'}
          </p>
          <Link href="/booking" className="btn-primary mt-8 !px-12 !py-4 !text-xl">Book <IconArrow size={20} /></Link>
        </section>

        {promos.length > 0 && (
          <section aria-label="Promo" className="mx-auto mb-10 max-w-3xl px-5">
            <ul className="space-y-2">
              {promos.slice(0, 3).map((p) => (
                <li key={p.id} className="rounded-2xl border border-grape/40 bg-grape-50 px-4 py-3" data-testid="home-promo">
                  <p className="font-bold">{p.name} <span className="font-semibold text-grape-600">· {describeDiscount(p)}</span></p>
                  <p className="text-sm text-ink-700">{p.description ? `${p.description} · ` : ''}{describeWhen(p)}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section id="ruangan" className="mx-auto max-w-3xl px-5">
          <RoomShowcase rooms={rooms} today={today} availability={availability} />
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  )
}

/** Judul beranda per baris. Enter di Admin = baris baru. Tanpa Enter, "Choose & Play" otomatis jadi tiga baris: "Choose", "&", "Play". */
function headlineLines(h: string): string[] {
  const t = (h || 'Pilih jam, langsung main.').replace(/\r/g, '').trim()
  const text = t.includes('\n') ? t : t.replace(' & ', '\n&\n')
  return text.split('\n').map((l) => l.trim()).filter(Boolean)
}
