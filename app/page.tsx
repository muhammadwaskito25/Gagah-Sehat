import Link from 'next/link'
import BookingFlow from '@/components/customer/BookingFlow'
import TodaySlots from '@/components/customer/TodaySlots'
import { BrandLink } from '@/components/Brand'
import { IconArrow, IconChat, IconPin, featureIcon } from '@/components/icons'
import { getPublicInfo, slotsFor } from '@/lib/server/booking'
import { getStore } from '@/lib/server/store'
import { DAY_NAMES, isClosedDay } from '@/lib/slots'
import { phoneDisplay, waLink } from '@/lib/format'

export const dynamic = 'force-dynamic'


export default async function HomePage() {
  let info: Awaited<ReturnType<typeof getPublicInfo>>
  try {
    info = await getPublicInfo()
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const { settings, room, packages, today } = info

  if (!room || packages.length === 0) {
    return (
      <main className="grid min-h-screen place-items-center px-5">
        <div className="max-w-md text-center">
          <BrandLink name={settings.brand_name} />
          <h1 className="mt-8 font-display text-3xl font-bold">Booking online segera dibuka</h1>
          <p className="mt-3 text-ink-700">Ruangan atau paket belum diatur. Silakan hubungi kami langsung.</p>
          {settings.whatsapp && (
            <a className="btn-primary mt-6" href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer">
              <IconChat size={18} /> Chat WhatsApp
            </a>
          )}
        </div>
      </main>
    )
  }

  // Jam kosong hari ini ditampilkan untuk paket terpendek.
  const quick = [...packages].sort((a, b) => a.duration_mins - b.duration_mins)[0]
  let slots: Awaited<ReturnType<typeof slotsFor>> = []
  try {
    slots = await slotsFor(await getStore(), settings, room, quick, today)
  } catch (e) {
    return <SetupProblem message={e instanceof Error ? e.message : String(e)} />
  }
  const closedToday = isClosedDay(settings, today)

  const hours = Array.from({ length: 7 }, (_, i) => {
    const d = settings.hours[String(i)]
    return { day: DAY_NAMES[i], text: d && d.open ? `${d.from} – ${d.to}` : 'Tutup' }
  })

  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <BrandLink name={settings.brand_name} />
        <nav className="flex items-center gap-1 text-sm font-bold">
          <Link href="/cek" className="rounded-full px-4 py-2 hover:bg-ink-100">Cek booking</Link>
          <a href="#pesan" className="btn-primary !px-4 !py-2 !text-sm">Pesan</a>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-8 lg:grid-cols-[1.1fr_0.9fr] lg:pt-14">
          <div>
            <h1 className="font-display text-5xl font-bold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
              Satu ruang, tinggal main.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-ink-700 sm:text-xl">
              {settings.tagline || 'Private space dengan TV, PS5, karaoke, dan board games. Pilih jam, datang, langsung seru.'}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a href="#pesan" className="btn-primary">Pilih jam main <IconArrow size={18} /></a>
              {settings.whatsapp && (
                <a href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer" className="btn-soft">
                  <IconChat size={18} /> Tanya dulu
                </a>
              )}
            </div>
            <ul className="mt-8 flex flex-wrap gap-2">
              {room.features.map((f, i) => {
                const Icon = featureIcon(f)
                return (
                  <li key={f} className={`flex items-center gap-2 rounded-full border border-ink-200 px-3.5 py-1.5 text-sm font-bold bg-white`}>
                    <Icon size={16} className="text-grape" /> {f}
                  </li>
                )
              })}
            </ul>
          </div>
          <TodaySlots slots={slots} packageId={quick.id} packageName={quick.name} durationMins={quick.duration_mins} today={today} closedToday={closedToday} />
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="grid gap-3 sm:grid-cols-3 sm:grid-rows-2">
            <Photo src="/images/room-1.jpg" alt={`Ruang ${room.name} dengan TV besar dan sofa`} className="aspect-[16/10] sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:min-h-[420px]" />
            <Photo src="/images/console.jpg" alt="Konsol PS5 dan stik" className="aspect-[16/10]" />
            <Photo src="/images/karaoke.jpg" alt="Mikrofon karaoke dan board games" className="aspect-[16/10]" />
          </div>
        </section>

        <BookingFlow settings={settings} room={room} packages={packages} today={today} />

        <section className="mx-auto mt-32 grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-2 lg:gap-16">
          <Photo src="/images/room-2.jpg" alt={`Suasana ${room.name}`} className="aspect-[4/3]" />
          <div>
            <h2 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Isi ruangannya</h2>
            <p className="mt-3 max-w-lg text-lg text-ink-700">{room.description || `${room.name}, muat sampai ${room.capacity} orang.`}</p>
            <ul className="mt-6 divide-y divide-ink-200 border-y border-ink-200">
              {room.features.map((f) => {
                const Icon = featureIcon(f)
                return (
                  <li key={f} className="flex items-center gap-4 py-3.5 text-lg font-semibold">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-grape-100 text-grape"><Icon size={22} /></span>
                    {f}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>

        <section className="mx-auto mt-32 grid max-w-6xl gap-12 px-5 lg:grid-cols-2 lg:gap-16">
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Aturan main</h2>
            <ul className="mt-5 space-y-3 text-ink-700">
              <li className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />Booking bisa dibuat sampai {settings.max_advance_days} hari ke depan, paling lambat {settings.min_notice_mins} menit sebelum mulai.</li>
              <li className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />Pembayaran di kasir saat datang, tidak perlu transfer dulu.</li>
              <li className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />Batal gratis sampai {settings.cancel_before_mins >= 60 ? `${settings.cancel_before_mins / 60} jam` : `${settings.cancel_before_mins} menit`} sebelum mulai lewat halaman Cek booking.</li>
              <li className="flex gap-3"><span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />Maksimal {Math.min(settings.max_pax, room.capacity)} orang per sesi. Mau tambah waktu? Tanya kasir, selama jam setelahnya masih kosong.</li>
            </ul>
          </div>
          <div>
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Jam buka</h2>
            <dl className="mt-5 divide-y divide-ink-200 border-y border-ink-200">
              {hours.map((h) => (
                <div key={h.day} className="flex justify-between py-2.5">
                  <dt className="font-semibold">{h.day}</dt>
                  <dd className={h.text === 'Tutup' ? 'text-ink-500' : 'font-medium'}>{h.text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>

      <footer className="mt-28 border-t border-ink-200 bg-ink text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8 px-5 py-10">
          <div>
            <p className="font-display text-2xl font-bold">{settings.brand_name}</p>
            {settings.address && <p className="mt-2 flex max-w-sm items-start gap-2 text-white/80"><IconPin size={18} className="mt-1 shrink-0" />{settings.address}</p>}
          </div>
          <div className="flex flex-wrap gap-3">
            {settings.whatsapp && (
              <a className="btn-soft" href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer"><IconChat size={18} /> {phoneDisplay(settings.whatsapp.replace(/[^0-9]/g, ''))}</a>
            )}
            <Link href="/login" className="rounded-full border border-white/30 px-4 py-2.5 text-sm font-bold text-white/80 hover:border-white">Masuk staf</Link>
          </div>
        </div>
      </footer>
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

/** Tampil saat server belum bisa membaca database: menunjukkan apa yang kurang, tanpa membocorkan nilai rahasia. */
function SetupProblem({ message }: { message: string }) {
  const env: [string, boolean][] = [
    ['SUPABASE_URL (atau NEXT_PUBLIC_SUPABASE_URL)', !!(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)],
    ['SUPABASE_SERVICE_ROLE_KEY', !!process.env.SUPABASE_SERVICE_ROLE_KEY],
    ['SESSION_SECRET (min. 16 karakter)', (process.env.SESSION_SECRET ?? '').length >= 16],
    ['ADMIN_USERNAME', !!process.env.ADMIN_USERNAME],
    ['ADMIN_PASSWORD', !!process.env.ADMIN_PASSWORD],
  ]
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-lg rounded-chunk border border-ink-200 bg-white p-6 shadow-sticker">
        <h1 className="font-display text-2xl font-bold">Database belum siap</h1>
        <p className="mt-2 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{message}</p>
        <ul className="mt-4 space-y-1.5 text-sm">
          {env.map(([k, v]) => (
            <li key={k} className="flex items-center gap-2 font-semibold">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${v ? 'bg-mint text-ink' : 'bg-danger text-white'}`}>{v ? '✓' : '!'}</span>
              {k}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink-700">Tanda ! berarti variabel itu belum terbaca untuk environment deployment ini (Production atau Preview). Kalau semuanya ✓ tetapi pesan di atas menyebut tabel tidak ditemukan, jalankan <code>supabase/playroom.sql</code> di project Supabase yang sama dengan URL di atas.</p>
      </div>
    </main>
  )
}
