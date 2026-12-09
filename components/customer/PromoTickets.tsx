import Link from 'next/link'
import { IconArrow, IconCalendar, IconClock } from '@/components/icons'
import { durationLabel, rupiah } from '@/lib/format'
import { computeDiscount, describeWhen, PROMO_DAY_LABELS, PROMO_DAY_ORDER } from '@/lib/promo'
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
    const discount = computeDiscount(p, pkg.price)
    if (discount <= 0) continue
    if (!best || pkg.price < best.pkg.price) best = { pkg, discount }
  }
  return best
}

export default function PromoTickets({ promos, packages }: { promos: Promo[]; packages: Pkg[] }) {
  if (promos.length === 0) return null
  return (
    <section aria-label="Promo" className="mx-auto mb-12 max-w-3xl px-5">
      <h2 className="font-display text-2xl font-bold tracking-tight sm:text-3xl">Lagi ada promo</h2>
      <ul className="mt-4 space-y-4">
        {promos.slice(0, 3).map((p) => {
          const ex = examplePackage(p, packages)
          const everyDay = p.days.length === 0 || p.days.length === 7
          const hasTime = !!(p.time_from || p.time_to)
          const until = p.end_date ? `Sampai ${dayMonth(p.end_date)}` : p.start_date ? `Mulai ${dayMonth(p.start_date)}` : ''
          return (
            <li key={p.id} data-testid="home-promo" className="relative overflow-hidden rounded-chunk bg-ink text-white shadow-sticker">
              {/* Atas: besar potongan + nama promo */}
              <div className="flex items-center gap-4 p-4 sm:gap-5 sm:p-5">
                <div className="grid h-[88px] w-[88px] shrink-0 place-content-center rounded-2xl bg-grape text-center text-ink sm:h-24 sm:w-24">
                  <span className={`font-display font-bold leading-none tracking-tight ${p.discount_type === 'percent' ? 'text-[34px] sm:text-4xl' : 'text-[26px] sm:text-3xl'}`}>
                    {p.discount_type === 'percent' ? <>{p.discount_value}<span className="text-[0.6em]">%</span></> : <>−{short(p.discount_value)}</>}
                  </span>
                  <span className="mt-1 text-xs font-bold">{p.discount_type === 'percent' ? 'diskon' : 'potongan'}</span>
                </div>
                <div className="min-w-0">
                  <h3 className="font-display text-xl font-bold leading-tight sm:text-2xl">{p.name}</h3>
                  {p.description && <p className="mt-1 text-sm leading-snug text-white/70">{p.description}</p>}
                  {p.discount_type === 'percent' && p.max_discount ? <p className="mt-1 text-xs font-semibold text-white/55">Potongan maksimal {rupiah(p.max_discount)}</p> : null}
                </div>
              </div>

              {/* Garis sobekan */}
              <div className="relative h-0" aria-hidden="true">
                <div className="mx-5 border-t-2 border-dashed border-white/20" />
                <span className="absolute -left-2.5 -top-2.5 h-5 w-5 rounded-full bg-paper" />
                <span className="absolute -right-2.5 -top-2.5 h-5 w-5 rounded-full bg-paper" />
              </div>

              {/* Bawah: kapan berlaku, contoh harga, tombol */}
              <div className="p-4 pt-5 sm:p-5 sm:pt-6">
                {everyDay ? (
                  <p className="flex items-center gap-2 text-sm font-semibold"><IconCalendar size={16} className="text-grape" /> Setiap hari</p>
                ) : (
                  <div className="grid grid-cols-7 gap-1.5" role="img" aria-label={`Berlaku ${describeWhen({ ...p, time_from: null, time_to: null, start_date: null, end_date: null })}`}>
                    {PROMO_DAY_ORDER.map((d) => {
                      const on = p.days.includes(d)
                      return (
                        <span key={d} className={`grid h-9 place-items-center rounded-lg text-xs font-bold ${on ? 'bg-grape text-ink' : 'bg-white/10 text-white/35'}`}>
                          {PROMO_DAY_LABELS[d]}
                        </span>
                      )
                    })}
                  </div>
                )}

                {(hasTime || until) && (
                  <div className="mt-3.5 flex flex-wrap gap-x-5 gap-y-1.5 text-sm font-semibold">
                    {hasTime && (
                      <p className="flex items-center gap-2"><IconClock size={16} className="text-grape" /> Mulai main {p.time_from ?? '00:00'}–{p.time_to ?? '24:00'}</p>
                    )}
                    {until && <p className="flex items-center gap-2 text-white/75"><IconCalendar size={16} className="text-grape" /> {until}</p>}
                  </div>
                )}

                <div className="mt-5 flex items-center justify-between gap-3">
                  {ex ? (
                    <p className="min-w-0 leading-tight">
                      <span className="block text-xs font-semibold text-white/60">Contoh {durationLabel(ex.pkg.duration_mins)}</span>
                      <span className="text-sm text-white/55 line-through">{rupiah(ex.pkg.price)}</span>{' '}
                      <span className="font-display text-xl font-bold">{rupiah(ex.pkg.price - ex.discount)}</span>
                    </p>
                  ) : <span />}
                  <Link href="/booking" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-5 py-3 text-sm font-bold text-ink transition hover:bg-grape">
                    Pakai promo <IconArrow size={16} />
                  </Link>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
