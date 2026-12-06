import BookingFlow, { type InitialPick } from '@/components/customer/BookingFlow'
import InfoSections from '@/components/customer/InfoSections'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { getPublicInfo } from '@/lib/server/booking'
import { addDays } from '@/lib/slots'

export const dynamic = 'force-dynamic'

type SP = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function BookingPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, room, packages, today } = info
  if (!room || packages.length === 0) return <ComingSoon name={settings.brand_name} whatsapp={settings.whatsapp} />

  // Jam yang dipilih dari kartu "Kosong hari ini" di beranda: ?paket=…&tanggal=…&jam=…
  const pid = one(sp.paket)
  const tgl = one(sp.tanggal) ?? ''
  const jam = Number(one(sp.jam))
  const lastDay = addDays(today, Math.min(settings.max_advance_days, 30))
  const initial: InitialPick | null =
    packages.some((p) => p.id === pid) && /^\d{4}-\d{2}-\d{2}$/.test(tgl) && tgl >= today && tgl <= lastDay && Number.isInteger(jam) && jam >= 0 && jam < 1440
      ? { packageId: pid as string, date: tgl, startMin: jam }
      : null

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} />
      <main className="flex-1 pt-4 sm:pt-8">
        <BookingFlow settings={settings} room={room} packages={packages} today={today} initial={initial} />
        <div className="mx-auto mt-20 max-w-6xl px-5">
          <InfoSections settings={settings} room={room} />
        </div>
      </main>
      <SiteFooter settings={settings} />
    </div>
  )
}
