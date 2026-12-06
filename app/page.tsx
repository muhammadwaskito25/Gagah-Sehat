import Link from 'next/link'
import RoomShowcase from '@/components/customer/RoomShowcase'
import TodaySlots, { type PickSlot } from '@/components/customer/TodaySlots'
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

  // Jam kosong hari ini: tiap ruangan dihitung dengan paket terpendeknya, lalu digabung.
  // Satu jam dianggap kosong kalau minimal satu ruangan kosong, dan klik membawa ke ruangan itu.
  const quick = shortestOf(packages)!
  const merged = new Map<number, PickSlot>()
  try {
    const store = await getStore()
    for (const r of rooms) {
      const pkg = shortestOf(packagesForRoom(packages, r.id))!
      for (const s of await slotsFor(store, settings, r, pkg, today)) {
        const cur = merged.get(s.start_min)
        if (!cur || (!cur.available && s.available)) merged.set(s.start_min, { ...s, roomId: r.id, packageId: pkg.id })
      }
    }
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const slots = [...merged.values()].sort((a, b) => a.start_min - b.start_min)
  const closedToday = isClosedDay(settings, today)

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
          <TodaySlots slots={slots} packageName={quick.name} durationMins={quick.duration_mins} today={today} closedToday={closedToday} />
        </section>

        <section className="mx-auto max-w-3xl px-5">
          <RoomShowcase rooms={rooms} />
        </section>
      </main>

      <SiteFooter settings={settings} />
    </div>
  )
}
