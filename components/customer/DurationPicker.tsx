'use client'

import { IconMinus, IconPlus } from '@/components/icons'
import type { DurationQuote } from '@/lib/duration'
import { durationLabel, rupiah } from '@/lib/format'

export interface DurationChip {
  mins: number
  /** Teks kecil di bawah durasi, mis. "hemat 30rb". */
  hint?: string
}

interface Props {
  /** Kelipatan durasi (menit), biasanya paket terpendek. */
  step: number
  max: number
  mins: number
  onChange: (mins: number) => void
  quote: DurationQuote | null
  /** Harga akhir untuk durasi terpilih bila promo sudah bisa dihitung (jam mulai sudah dipilih). */
  promo?: { price: number; name: string } | null
  chips: DurationChip[]
  /** Durasi (kunci = menit) yang muat di jam terpilih. Yang false dinonaktifkan. */
  fits?: Record<string, boolean> | null
}

export default function DurationPicker({ step, max, mins, onChange, quote, promo = null, chips, fits = null }: Props) {
  const ok = (m: number) => m >= step && m <= max && (fits ? fits[String(m)] !== false : true)
  const btn = 'grid h-12 w-12 shrink-0 place-items-center rounded-full border border-ink-200 bg-white text-ink transition hover:border-grape enabled:active:scale-95 disabled:cursor-not-allowed disabled:opacity-35 sm:h-14 sm:w-14'
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-5" data-testid="duration-picker">
      <div className="flex items-center justify-between gap-3">
        <button type="button" className={btn} aria-label={`Kurangi ${durationLabel(step)}`} disabled={mins - step < step} onClick={() => onChange(mins - step)}>
          <IconMinus size={22} />
        </button>
        <div className="min-w-0 text-center" aria-live="polite">
          <p className="font-display text-4xl font-bold leading-none sm:text-5xl" data-testid="duration-label">{durationLabel(mins)}</p>
          {quote ? (
            <>
              <p className="mt-2 text-xl font-bold">
                {promo ? (
                  <>
                    <span className="mr-1.5 text-base font-semibold text-ink-500 line-through">{rupiah(quote.price)}</span>
                    {rupiah(promo.price)}
                  </>
                ) : (
                  rupiah(quote.price)
                )}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-ink-500">
                {promo ? `Promo ${promo.name}` : quote.breakdown}
                {!promo && quote.saving > 0 ? ` · hemat ${rupiah(quote.saving)}` : ''}
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm font-semibold text-danger">Durasi ini tidak tersedia</p>
          )}
        </div>
        <button type="button" className={btn} aria-label={`Tambah ${durationLabel(step)}`} disabled={!ok(mins + step)} onClick={() => onChange(mins + step)}>
          <IconPlus size={22} />
        </button>
      </div>

      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap justify-center gap-2" role="radiogroup" aria-label="Pilihan cepat durasi">
          {chips.map((c) => {
            const sel = c.mins === mins
            const can = sel || ok(c.mins)
            return (
              <button
                key={c.mins}
                type="button"
                role="radio"
                aria-checked={sel}
                disabled={!can}
                onClick={() => onChange(c.mins)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-bold transition ${sel ? 'border-grape bg-grape text-ink' : can ? 'border-ink-200 bg-white hover:border-grape' : 'border-transparent bg-ink-100 text-ink-300'}`}
              >
                {durationLabel(c.mins)}
                {c.hint && can && !sel ? <span className="ml-1.5 text-xs font-semibold text-grape-600">{c.hint}</span> : null}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
