import { DAY_NAMES } from '@/lib/slots'
import type { Room, Settings } from '@/lib/types'

/** Aturan main dan jam buka, ditaruh di bawah form booking supaya semua info ada di satu tempat. */
export default function InfoSections({ settings, rooms }: { settings: Settings; rooms: Room[] }) {
  const capacity = Math.max(...rooms.map((r) => r.capacity))
  const hours = Array.from({ length: 7 }, (_, i) => {
    const d = settings.hours[String(i)]
    return { day: DAY_NAMES[i], text: d && d.open ? `${d.from} – ${d.to}` : 'Tutup' }
  })
  const cancel = settings.cancel_before_mins >= 60 ? `${settings.cancel_before_mins / 60} jam` : `${settings.cancel_before_mins} menit`
  const dot = <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />
  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
      <section>
        <h2 className="font-display text-3xl font-bold tracking-tight">Aturan main</h2>
        <ul className="mt-5 space-y-3 text-ink-700">
          <li className="flex gap-3">{dot}Booking bisa dibuat sampai {settings.max_advance_days} hari ke depan, paling lambat {settings.min_notice_mins} menit sebelum mulai.</li>
          <li className="flex gap-3">{dot}Pembayaran di kasir saat datang, tidak perlu transfer dulu.</li>
          <li className="flex gap-3">{dot}Batal gratis sampai {cancel} sebelum mulai lewat halaman Cek booking.</li>
          <li className="flex gap-3">{dot}Maksimal {Math.min(settings.max_pax, capacity)} orang per sesi. Mau tambah waktu? Tanya kasir, selama jam setelahnya masih kosong.</li>
        </ul>
      </section>
      <section>
        <h2 className="font-display text-3xl font-bold tracking-tight">Jam buka</h2>
        <dl className="mt-5 divide-y divide-ink-200 border-y border-ink-200">
          {hours.map((h) => (
            <div key={h.day} className="flex justify-between py-2.5">
              <dt className="font-semibold">{h.day}</dt>
              <dd className={h.text === 'Tutup' ? 'text-ink-500' : 'font-medium'}>{h.text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
