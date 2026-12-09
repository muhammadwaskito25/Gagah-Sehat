import BookingFlow, { type InitialPick } from '@/components/customer/BookingFlow'
import InfoSections from '@/components/customer/InfoSections'
import SiteHeader from '@/components/SiteHeader'
import SiteFooter from '@/components/SiteFooter'
import { ComingSoon, SetupProblem } from '@/components/SetupProblem'
import { getPublicInfo } from '@/lib/server/booking'
import { packagesForRoom } from '@/lib/rooms'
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
  const { settings, rooms, packages, promos, today } = info
  if (rooms.length === 0) return <ComingSoon name={settings.brand_name} whatsapp={settings.whatsapp} />

  // Dari beranda: ?ruangan=… (pilih ruangan) dan ?paket=…&tanggal=…&jam=… (jam dari kartu "Kosong hari ini")
  const rid = one(sp.ruangan)
  const picked = rooms.find((r) => r.id === rid)
  const pid = one(sp.paket)
  const tgl = one(sp.tanggal) ?? ''
  const jam = Number(one(sp.jam))
  const lastDay = addDays(today, Math.min(settings.max_advance_days, 30))
  const initial: InitialPick | null =
    picked && packagesForRoom(packages, picked.id).some((p) => p.id === pid) && /^\d{4}-\d{2}-\d{2}$/.test(tgl) && tgl >= today && tgl <= lastDay && Number.isInteger(jam) && jam >= 0 && jam < 1440
      ? { roomId: picked.id, packageId: pid as string, date: tgl, startMin: jam }
      : null

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader name={settings.brand_name} />
      <main className="flex-1 pt-4 sm:pt-8">
        <BookingFlow settings={settings} rooms={rooms} packages={packages} promos={promos} today={today} initial={initial} initialRoomId={picked?.id} />
        <div className="mx-auto mt-20 max-w-6xl px-5">
          <InfoSections settings={settings} rooms={rooms} />
        </div>
      </main>
      <SiteFooter settings={settings} />
    </div>
  )
}
