import Link from 'next/link'
import { IconArrow, IconCalendar, IconClock } from '@/components/icons'
import { durationLabel, rupiah } from '@/lib/format'
import { computeDiscount, describeDays, promoStatus } from '@/lib/promo'
import type { Clock } from '@/lib/slots'
import type { Pkg, Promo } from '@/lib/types'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const dayMonth = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`

/** 10000 -> "10rb", 1500000 -> "1,5jt" */
function short(n: number): string {
  if (n >= 1_000_000) return `${+(n / 1_000_000).toFixed(1)}jt`.replace('.', ',')
  if (n >= 1000) return `${+(n / 1000).toFixed(1)}rb`.replace('.', ',')
  return String(n)
}

/** Paket termurah yang kena promo ini, untuk contoh harga. */
function examplePackage(p: Promo, packages: Pkg[]): { pkg: Pkg; discount: number } | null {
  let best: { pkg: Pkg; discount: number } | null = null
  for (const pkg of packages) {
    if (p.package_ids.length && !p.package_ids.includes(pkg.id)) continue
    if (p.room_ids.length && pkg.room_id && !p.room_ids.includes(pkg.room_id)) continue
    const discount = computeDiscount(p, pkg.price, pkg.duration_mins)
    if (discount <= 0) continue
    if (!best || pkg.price < best.pkg.price) best = { pkg, discount }
  }
  return best
}

export default function PromoTickets({ promos, packages, now }: { promos: Promo[]; packages: Pkg[]; now: Clock }) {
  if (promos.length === 0) return null
  return (
    <section aria-label="Promo" className="mx-auto mb-10 max-w-3xl px-5">
      <h2 className="font-display text-xl font-bold tracking-tight sm:text-3xl">Lagi ada promo</h2>
      <ul className="mt-3 space-y-3">
        {promos.slice(0, 3).map((p) => {
          const ex = examplePackage(p, packages)
          const st = promoStatus(p, now)
          const everyDay = p.days.length === 0 || p.days.length === 7
          const hasTime = !!(p.time_from || p.time_to)
          const until = p.end_date ? `Sampai ${dayMonth(p.end_date)}` : p.start_date ? `Mulai ${dayMonth(p.start_date)}` : ''
          const fine = [until, p.discount_type === 'percent' && p.max_discount ? `maks ${rupiah(p.max_discount)}` : ''].filter(Boolean).join(' · ')
          return (
            <li key={p.id} data-testid="home-promo" className="relative overflow-hidden rounded-2xl bg-ink text-white shadow-sticker">
              <div className="flex items-center gap-3.5 p-3.5 sm:gap-4 sm:p-4">
                <div className={`grid h-[68px] w-[68px] shrink-0 place-content-center rounded-xl text-center sm:h-20 sm:w-20 ${st.live ? 'bg-grape text-ink' : 'bg-white/15 text-white/70'}`}>
                  <span className={`font-display font-bold leading-none tracking-tight ${p.discount_type === 'percent' ? 'text-[28px] sm:text-3xl' : 'text-[20px] sm:text-2xl'}`}>
                    {p.discount_type === 'percent' ? <>{p.discount_value}<span className="text-[0.6em]">%</span></> : <>−{short(p.discount_value)}</>}
                  </span>
                  <span className="mt-0.5 text-[11px] font-bold leading-none">{p.discount_type === 'percent' ? 'diskon' : p.per_hour ? 'per jam' : 'potongan'}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <p data-testid="promo-status" className={`mb-1 inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${st.live ? 'bg-grape text-ink' : 'bg-white/15 text-white/80'}`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${st.live ? 'bg-ink' : 'bg-white/60'}`} />
                    {st.live ? `Berlaku sekarang${st.until ? ` · sampai ${st.until}` : ''}` : `Belum berlaku · ${st.label}`}
                  </p>
                  <h3 className="font-display text-lg font-bold leading-tight sm:text-xl">{p.name}</h3>
                  {p.description && <p className="mt-0.5 line-clamp-1 text-[13px] text-white/70">{p.description}</p>}
                  <div className="mt-1.5 space-y-1 text-[13px] font-semibold">
                    <p className="flex items-center gap-1.5"><IconCalendar size={14} className="shrink-0 text-grape" /> {everyDay ? 'Setiap hari' : describeDays(p)}</p>
                    {hasTime && <p className="flex items-center gap-1.5"><IconClock size={14} className="shrink-0 text-grape" /> {p.time_from ?? '00:00'}–{p.time_to ?? '24:00'}</p>}
                  </div>
                  {fine && <p className="mt-1 text-xs font-medium text-white/55">{fine}</p>}
                </div>
              </div>

              <div className="relative h-0" aria-hidden="true">
                <div className="mx-4 border-t-2 border-dashed border-white/20" />
                <span className="absolute -left-2 -top-2 h-4 w-4 rounded-full bg-paper" />
                <span className="absolute -right-2 -top-2 h-4 w-4 rounded-full bg-paper" />
              </div>

              <div className="flex items-center justify-between gap-3 px-3.5 py-3 sm:px-4">
                {ex ? (
                  <p className="min-w-0 leading-tight">
                    <span className="block text-[11px] font-semibold text-white/55">Contoh {durationLabel(ex.pkg.duration_mins)}</span>
                    <span className="text-xs text-white/50 line-through">{rupiah(ex.pkg.price)}</span>{' '}
                    <span className="font-display text-lg font-bold">{rupiah(ex.pkg.price - ex.discount)}</span>
                  </p>
                ) : <span />}
                <Link href="/booking" className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-bold transition ${st.live ? 'bg-white text-ink hover:bg-grape' : 'border border-white/30 text-white hover:bg-white/10'}`}>
                  {st.live ? 'Pakai promo' : 'Pesan jam promo'} <IconArrow size={15} />
                </Link>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
