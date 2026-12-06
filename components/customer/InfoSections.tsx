import { DAY_NAMES } from '@/lib/slots'
import type { Room, Settings } from '@/lib/types'

/** Aturan main dan jam buka, ditaruh di bawah form booking supaya semua info ada di satu tempat. */
export default function InfoSections({ settings, rooms }: { settings: Settings; rooms: Room[] }) {
  const capacity = Math.max(...rooms.map((r) => r.capacity))
  // Hari berurutan dengan jam sama digabung, mis. "Senin–Kamis 10:00–22:00".
  const groups: { days: number[]; text: string }[] = []
  for (const i of [1, 2, 3, 4, 5, 6, 0]) {
    const d = settings.hours[String(i)]
    const text = d && d.open ? `${d.from}–${d.to}` : 'Tutup'
    const last = groups[groups.length - 1]
    if (last && last.text === text) last.days.push(i)
    else groups.push({ days: [i], text })
  }
  const cancel = settings.cancel_before_mins >= 60 ? `${settings.cancel_before_mins / 60} jam` : `${settings.cancel_before_mins} menit`
  const dot = <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-grape" />
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_auto] lg:gap-16">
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
        <h2 className="font-display text-xl font-bold tracking-tight">Jam buka</h2>
        <ul className="mt-2 max-w-xs space-y-1 text-sm text-ink-700">
          {groups.map((g) => (
            <li key={g.days[0]} className="flex justify-between gap-4">
              <span className="font-semibold">{g.days.length === 1 ? DAY_NAMES[g.days[0]] : `${DAY_NAMES[g.days[0]]}–${DAY_NAMES[g.days[g.days.length - 1]]}`}</span>
              <span className={g.text === 'Tutup' ? 'text-ink-500' : ''}>{g.text}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
