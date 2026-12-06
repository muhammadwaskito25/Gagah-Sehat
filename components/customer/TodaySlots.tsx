'use client'

import { IconArrow } from '@/components/icons'
import { dateLong, durationLabel } from '@/lib/format'
import type { Slot } from '@/lib/slots'
import { PICK_EVENT, type PickDetail } from './BookingFlow'

interface Props {
  slots: Slot[]
  packageId: string | null
  packageName: string
  durationMins: number
  today: string
  closedToday: boolean
}

/** Kartu tiket "kosong hari ini": klik jam akan membuka langkah data di form booking. */
export default function TodaySlots({ slots, packageId, packageName, durationMins, today, closedToday }: Props) {
  const upcoming = slots.filter((s) => s.reason !== 'past') // jam yang sudah lewat tidak perlu ditampilkan
  const free = upcoming.filter((s) => s.available)
  const pick = (s: Slot) => {
    if (!packageId) return
    const detail: PickDetail = { packageId, date: today, startMin: s.start_min }
    window.dispatchEvent(new CustomEvent(PICK_EVENT, { detail }))
  }
  return (
    <div style={{ filter: 'drop-shadow(0 14px 22px rgba(22,18,58,.12))' }}>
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
                {upcoming.map((s) => (
                  <button
                    key={s.start_min}
                    type="button"
                    disabled={!s.available}
                    onClick={() => pick(s)}
                    className={`rounded-xl border py-2 font-display text-lg font-bold transition ${
                      s.available ? 'border-grape/40 bg-grape-50 text-grape-600 hover:border-grape hover:bg-grape-100' : 'border-transparent bg-ink-100 text-ink-300 line-through'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="dash-h mx-6 h-[2px]" />
        <a href="#pesan" className="flex items-center justify-between p-6 font-bold hover:text-grape">
          Pilih paket atau tanggal lain <IconArrow size={18} />
        </a>
      </div>
    </div>
  )
}
