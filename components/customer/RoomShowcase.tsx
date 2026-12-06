import Link from 'next/link'
import PhotoSlider from '@/components/customer/PhotoSlider'
import { IconArrow } from '@/components/icons'
import { durationLabel, rupiah } from '@/lib/format'
import type { PublicRoom } from '@/lib/server/booking'

/** Jam kosong hari ini untuk satu ruangan (paket terpendeknya). */
export interface RoomToday {
  packageId: string
  times: { start_min: number; label: string }[]
  closed: boolean
}

const SHOWN = 5

/** Satu kartu foto per ruangan: nama dan fasilitas di bawah foto, harga mulai di pojok kiri atas. */
export default function RoomShowcase({ rooms, today, availability }: { rooms: PublicRoom[]; today: string; availability: Record<string, RoomToday> }) {
  return (
    <ul className="space-y-10" aria-label="Ruangan">
      {rooms.map((r) => {
        const av = availability[r.id]
        const more = encodeURIComponent(r.id)
        return (
        <li key={r.id}>
          <PhotoSlider
            photos={r.photos}
            alt={`Ruang ${r.name}`}
            className="aspect-square sm:aspect-[16/9]"
            badge={
              <span className="inline-flex items-baseline gap-1 rounded-full bg-white/90 px-3.5 py-1.5 text-sm font-bold text-ink shadow-sm backdrop-blur-sm">
                <span className="font-semibold text-ink-500">Mulai</span>
                {rupiah(r.from_price)}
                <span className="font-semibold text-ink-500">/ {durationLabel(r.from_mins)}</span>
              </span>
            }
          >
            <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{r.name}</h2>
            {r.features.length > 0 && <p className="mt-1.5 text-base text-white/85 sm:text-lg">{sentence(r.features)}</p>}
          </PhotoSlider>
          <p className="mt-4 text-ink-700">
            {r.description} Muat sampai {r.capacity} orang.
          </p>
          <div className="mt-3 flex items-center gap-2 overflow-x-auto whitespace-nowrap pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <span className="shrink-0 text-sm font-semibold text-ink-500">
              {av?.closed ? 'Hari ini tutup' : av && av.times.length === 0 ? 'Hari ini penuh' : 'Kosong hari ini'}
            </span>
            {av?.times.slice(0, SHOWN).map((t) => (
              <Link
                key={t.start_min}
                href={`/booking?ruangan=${more}&paket=${encodeURIComponent(av.packageId)}&tanggal=${today}&jam=${t.start_min}`}
                className="shrink-0 rounded-full border border-grape/40 bg-grape-50 px-3 py-1 text-sm font-bold text-grape-600 transition hover:border-grape hover:bg-grape-100"
              >
                {t.label}
              </Link>
            ))}
            <Link href={`/booking?ruangan=${more}`} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-ink-200 px-3 py-1 text-sm font-bold transition hover:border-grape">
              {av && av.times.length > SHOWN ? `+${av.times.length - SHOWN} lagi` : 'Jam lain'} <IconArrow size={14} />
            </Link>
          </div>
        </li>
        )
      })}
    </ul>
  )
}

/** ["TV 55 inch", "PS5", "Karaoke"] jadi "TV 55 inch, PS5, dan karaoke". */
function sentence(items: string[]): string {
  const xs = items.map((x) => (/^[A-Z][a-z]/.test(x) ? x[0].toLowerCase() + x.slice(1) : x))
  if (xs.length <= 1) return xs.join('')
  if (xs.length === 2) return `${xs[0]} dan ${xs[1]}`
  return `${xs.slice(0, -1).join(', ')}, dan ${xs[xs.length - 1]}`
}
