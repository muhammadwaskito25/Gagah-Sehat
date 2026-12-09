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
            <li key={p.id} data-testid="home-promo" className="relative flex overflow-hidden rounded-chunk bg-ink text-white shadow-sticker">
              {/* Sobekan kiri: besar potongan */}
              <div className="relative flex w-[34%] min-w-[104px] shrink-0 flex-col items-center justify-center bg-grape px-3 py-5 text-center text-ink">
                <span className="font-display text-[44px] font-bold leading-none tracking-tight sm:text-6xl">
                  {p.discount_type === 'percent' ? <>{p.discount_value}<span className="text-[0.55em]">%</span></> : <>−{short(p.discount_value)}</>}
                </span>
                <span className="mt-1.5 text-sm font-bold">{p.discount_type === 'percent' ? 'diskon' : 'potongan'}</span>
                {p.discount_type === 'percent' && p.max_discount ? <span className="mt-0.5 text-xs font-semibold opacity-75">maks {short(p.max_discount)}</span> : null}
                {/* Lubang perforasi */}
                <span aria-hidden="true" className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-paper" />
                <span aria-hidden="true" className="absolute -bottom-3 -right-3 h-6 w-6 rounded-full bg-paper" />
              </div>

              <div className="min-w-0 flex-1 border-l-2 border-dashed border-paper/30 p-4 sm:p-5">
                <h3 className="font-display text-xl font-bold leading-tight sm:text-2xl">{p.name}</h3>
                {p.description && <p className="mt-0.5 text-sm text-white/70">{p.description}</p>}

                {everyDay ? (
                  <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold"><IconCalendar size={15} className="text-grape" /> Setiap hari</p>
                ) : (
                  <div className="mt-3 flex gap-1" role="img" aria-label={`Berlaku ${describeWhen({ ...p, time_from: null, time_to: null, start_date: null, end_date: null })}`}>
                    {PROMO_DAY_ORDER.map((d) => {
                      const on = p.days.includes(d)
                      return (
                        <span key={d} className={`grid h-7 min-w-0 flex-1 place-items-center rounded-md text-[11px] font-bold sm:h-8 sm:text-xs ${on ? 'bg-grape text-ink' : 'border border-white/20 text-white/35 line-through decoration-white/30'}`}>
                          {PROMO_DAY_LABELS[d]}
                        </span>
                      )
                    })}
                  </div>
                )}

                <div className="mt-3 space-y-1 text-sm">
                  {hasTime && (
                    <p className="flex items-center gap-1.5 font-semibold">
                      <IconClock size={15} className="text-grape" />
                      <span>Mulai main {p.time_from ?? '00:00'}–{p.time_to ?? '24:00'}</span>
                    </p>
                  )}
                  {until && <p className="flex items-center gap-1.5 font-semibold text-white/75"><IconCalendar size={15} className="text-grape" /> {until}</p>}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                  {ex ? (
                    <p className="text-sm text-white/70">
                      {durationLabel(ex.pkg.duration_mins)}:{' '}
                      <span className="line-through">{rupiah(ex.pkg.price)}</span>{' '}
                      <span className="font-display text-lg font-bold text-white">{rupiah(ex.pkg.price - ex.discount)}</span>
                    </p>
                  ) : <span />}
                  <Link href="/booking" className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-grape">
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
