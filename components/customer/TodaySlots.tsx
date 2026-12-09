import Link from 'next/link'
import { dateLong, durationLabel } from '@/lib/format'
import type { Slot } from '@/lib/slots'

/** Satu jam kosong beserta ruangan dan paket yang dipakai kalau jam itu diklik. */
export type PickSlot = Slot & { roomId: string; packageId: string }

interface Props {
  slots: PickSlot[]
  packageName: string
  durationMins: number
  today: string
  closedToday: boolean
}

/** Kartu tiket "kosong hari ini": klik jam membuka halaman booking dengan jam itu sudah terpilih. */
export default function TodaySlots({ slots, packageName, durationMins, today, closedToday }: Props) {
  const upcoming = slots.filter((s) => s.reason !== 'past') // jam yang sudah lewat tidak perlu ditampilkan
  const free = upcoming.filter((s) => s.available)
  return (
    <div style={{ filter: 'drop-shadow(0 14px 22px rgba(10,10,10,.12))' }}>
      <div className="ticket overflow-hidden border border-ink-200 bg-white">
        <div className="flex items-start justify-between gap-3 p-6">
          <div>
            <p className="font-display text-2xl font-bold tracking-tight">Kosong hari ini</p>
            <p className="text-sm font-semibold text-ink-500">{dateLong(today)}</p>
          </div>
          <span className="rounded-full border border-ink-200 bg-mint-100 px-3 py-1 text-xs font-bold">
            {closedToday ? 'Tutup' : `${free.length} jam`}
          </span>
        </div>
        <div className="dash-h mx-6 h-[2px]" />
        <div className="p-6">
          {upcoming.length === 0 ? (
            <p className="rounded-xl bg-ink-100 p-4 text-sm font-semibold text-ink-700">
              {closedToday ? 'Hari ini kami tutup. Pilih tanggal lain di form pemesanan.' : 'Tidak ada jam tersisa hari ini. Coba besok.'}
            </p>
          ) : (
            <>
              <p className="mb-3 text-sm font-bold text-ink-700">Paket {packageName} · {durationLabel(durationMins)}</p>
              <div className="grid grid-cols-3 gap-2">
                {upcoming.map((s) =>
                  s.available ? (
                    <Link
                      key={s.start_min}
                      href={`/booking?ruangan=${encodeURIComponent(s.roomId)}&paket=${encodeURIComponent(s.packageId)}&tanggal=${today}&jam=${s.start_min}`}
                      className="rounded-xl border border-grape/40 bg-grape-50 py-2 text-center font-display text-lg font-bold text-grape-600 transition hover:border-grape hover:bg-grape-100"
                    >
                      {s.label}
                    </Link>
                  ) : (
                    <span key={s.start_min} className="rounded-xl bg-ink-100 py-2 text-center font-display text-lg font-bold text-ink-300 line-through" aria-disabled="true">
                      {s.label}
                    </span>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
