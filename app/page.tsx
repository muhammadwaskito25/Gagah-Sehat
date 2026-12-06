import Link from 'next/link'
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
          <div className="grid items-center gap-8 lg:grid-cols-2 lg:gap-12">
            <Photo src="/images/room-1.jpg" alt={`Ruang ${room.name} dengan TV besar dan sofa`} className="aspect-[4/3]" />
            <div className="min-w-0">
              <h2 id="ruangan" className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{room.name}</h2>
              <p className="mt-3 text-lg text-ink-700">{room.description || `Satu ruangan tertutup, muat sampai ${room.capacity} orang.`}</p>

              <ul className="mt-6 divide-y divide-ink-200 border-y border-ink-200">
                {room.features.map((f) => {
                  const Icon = featureIcon(f)
                  const note = featureNote(f)
                  return (
                    <li key={f} className="flex items-center gap-4 py-3.5">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-grape-100 text-grape"><Icon size={22} /></span>
                      <div className="min-w-0">
                        <p className="font-bold">{f}</p>
                        {note && <p className="text-sm text-ink-500">{note}</p>}
                      </div>
                    </li>
                  )
                })}
              </ul>

              <dl className="mt-5 divide-y divide-ink-200 border-b border-ink-200">
                <Fact label="Kapasitas" value={`Sampai ${room.capacity} orang`} />
                {cheapest && <Fact label="Harga mulai" value={`${rupiah(cheapest.price)} / ${durationLabel(cheapest.duration_mins)}`} />}
                <Fact label="Hari ini" value={todayText} muted={todayText === 'Tutup'} />
              </dl>
            </div>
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

function Fact({ label, value, muted = false }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="font-semibold">{label}</dt>
      <dd className={muted ? 'text-ink-500' : 'font-medium'}>{value}</dd>
    </div>
  )
}

/** Keterangan singkat di bawah nama fasilitas. Ubah kalimatnya di sini kalau isi ruanganmu berbeda. */
function featureNote(name: string): string {
  const n = name.toLowerCase()
  if (/tv|layar|monitor|proyektor/.test(n)) return 'Layar besar buat nonton dan main bareng'
  if (/karaoke|mic/.test(n)) return 'Mikrofon sudah disiapkan'
  if (/board|kartu|catur|uno/.test(n)) return 'Beberapa pilihan board game'
  if (/ps|playstation|konsol|console|switch|xbox/.test(n)) return 'Konsol dan stik sudah disiapkan'
  return ''
}
