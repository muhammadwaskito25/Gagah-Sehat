import Link from 'next/link'
import PhotoSlider from '@/components/customer/PhotoSlider'
import { durationLabel, rupiah } from '@/lib/format'
import type { PublicRoom } from '@/lib/server/booking'

/** Satu kartu foto per ruangan: nama dan fasilitas di bawah foto, harga mulai di pojok kiri atas. */
export default function RoomShowcase({ rooms }: { rooms: PublicRoom[] }) {
  const many = rooms.length > 1
  return (
    <ul className="space-y-10" aria-label="Ruangan">
      {rooms.map((r) => (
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
          {many && (
            <Link href={`/booking?ruangan=${encodeURIComponent(r.id)}`} className="btn-soft mt-3">
              Pesan {r.name}
            </Link>
          )}
        </li>
      ))}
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
