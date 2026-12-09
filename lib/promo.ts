import { addDays, dowOf, type Clock } from './slots'
import type { Pkg, Promo } from './types'

export const PROMO_DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']
/** Urutan tampil Senin dulu. */
export const PROMO_DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]

export interface PromoContext {
  roomId: string
  packageId: string
  date: string // YYYY-MM-DD
  /** Menit sejak 00:00 saat sesi dimulai. Jam promo dicocokkan dengan jam mulai main. */
  startMin: number
  /** Lama sesi (menit), untuk promo rupiah yang dipotong per jam. Kosong dianggap 60. */
  mins?: number
}

const toMin = (t: string | null): number | null => {
  if (!t) return null
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m || 0)
}

/** Apakah promo berlaku untuk sesi ini (belum menghitung besar potongan). */
export function isPromoApplicable(p: Promo, ctx: PromoContext): boolean {
  if (!p.is_active) return false
  if (p.room_ids.length > 0 && !p.room_ids.includes(ctx.roomId)) return false
  if (p.package_ids.length > 0 && !p.package_ids.includes(ctx.packageId)) return false
  if (p.start_date && ctx.date < p.start_date) return false
  if (p.end_date && ctx.date > p.end_date) return false
  if (p.days.length > 0 && !p.days.includes(dowOf(ctx.date))) return false
  const from = toMin(p.time_from)
  const to = toMin(p.time_to)
  if (from !== null && ctx.startMin < from) return false
  if (to !== null && ctx.startMin >= to) return false
  return true
}

/** Potongan untuk harga tertentu. Selalu bulat dan antara 0 dan harga. */
export function computeDiscount(p: Promo, price: number, mins = 60): number {
  if (!(price > 0)) return 0
  let d: number
  if (p.discount_type === 'percent') {
    d = Math.floor((price * Math.min(Math.max(p.discount_value, 0), 100)) / 100)
    if (p.max_discount && p.max_discount > 0) d = Math.min(d, p.max_discount)
  } else {
    d = Math.max(p.discount_value, 0)
    if (p.per_hour) d = (d * Math.max(mins, 0)) / 60
  }
  return Math.min(Math.max(Math.floor(d), 0), price)
}

export interface PromoPrice {
  /** Harga yang dibayar (setelah promo). */
  price: number
  original: number
  discount: number
  promo: Promo | null
}

/** Pilih satu promo dengan potongan terbesar. Promo tidak ditumpuk; kalau seri, yang id-nya lebih kecil. */
export function priceWithPromo(promos: Promo[], ctx: PromoContext, original: number): PromoPrice {
  let best: { promo: Promo; discount: number } | null = null
  for (const p of promos) {
    if (!isPromoApplicable(p, ctx)) continue
    const d = computeDiscount(p, original, ctx.mins)
    if (d <= 0) continue
    if (!best || d > best.discount || (d === best.discount && p.id < best.promo.id)) best = { promo: p, discount: d }
  }
  return best ? { price: original - best.discount, original, discount: best.discount, promo: best.promo } : { price: original, original, discount: 0, promo: null }
}

/**
 * Seperti priceWithPromo, untuk sesi yang terdiri dari beberapa paket (durasi bebas).
 * Promo yang dibatasi ke paket tertentu hanya memotong bagian harga dari paket itu.
 */
export function priceWithPromoParts(promos: Promo[], ctx: Omit<PromoContext, 'packageId'>, parts: Pkg[], original: number): PromoPrice {
  let best: { promo: Promo; discount: number } | null = null
  for (const p of promos) {
    if (!isPromoApplicable({ ...p, package_ids: [] }, { ...ctx, packageId: '' })) continue
    const scoped = p.package_ids.length ? parts.filter((x) => p.package_ids.includes(x.id)) : parts
    if (scoped.length === 0) continue
    const d = computeDiscount(p, scoped.reduce((a, x) => a + x.price, 0), scoped.reduce((a, x) => a + x.duration_mins, 0))
    if (d <= 0) continue
    if (!best || d > best.discount || (d === best.discount && p.id < best.promo.id)) best = { promo: p, discount: d }
  }
  return best ? { price: original - best.discount, original, discount: best.discount, promo: best.promo } : { price: original, original, discount: 0, promo: null }
}

const rp = (n: number) => 'Rp ' + n.toLocaleString('id-ID')

/** "Diskon 20% (maks Rp 15.000)" atau "Potongan Rp 10.000". */
export function describeDiscount(p: Promo): string {
  if (p.discount_type === 'percent') return `Diskon ${p.discount_value}%${p.max_discount ? ` (maks ${rp(p.max_discount)})` : ''}`
  return `Potongan ${rp(p.discount_value)}${p.per_hour ? ' per jam' : ''}`
}

const DAY_FULL = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

/** Hari berlaku dalam kata utuh: "Senin – Jumat", "Sabtu & Minggu", "Senin, Rabu, Jumat". Kosong kalau setiap hari. */
export function describeDays(p: Pick<Promo, 'days'>): string {
  if (p.days.length === 0 || p.days.length >= 7) return ''
  const ordered = PROMO_DAY_ORDER.filter((d) => p.days.includes(d))
  const runs: number[][] = []
  for (const d of ordered) {
    const last = runs[runs.length - 1]
    if (last && PROMO_DAY_ORDER.indexOf(d) === PROMO_DAY_ORDER.indexOf(last[last.length - 1]) + 1) last.push(d)
    else runs.push([d])
  }
  const parts = runs.map((r) => (r.length >= 3 ? `${DAY_FULL[r[0]]} – ${DAY_FULL[r[r.length - 1]]}` : r.map((d) => DAY_FULL[d]).join(' & ')))
  return parts.length > 2 ? parts.slice(0, -1).join(', ') + ' & ' + parts[parts.length - 1] : parts.join(parts.length === 2 ? ' & ' : '')
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
const dayMonth = (d: string) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]}`

/** Kapan promo berlaku, singkat. Contoh: "Sen–Kam, mulai main 10:00–14:00, sampai 31 Des". */
export function describeWhen(p: Promo): string {
  const parts: string[] = []
  if (p.days.length > 0 && p.days.length < 7) {
    const ordered = PROMO_DAY_ORDER.filter((d) => p.days.includes(d))
    // Hari berurutan (mis. Sen Sel Rab Kam) ditulis "Sen–Kam"
    const runs: number[][] = []
    for (const d of ordered) {
      const last = runs[runs.length - 1]
      if (last && PROMO_DAY_ORDER.indexOf(d) === PROMO_DAY_ORDER.indexOf(last[last.length - 1]) + 1) last.push(d)
      else runs.push([d])
    }
    parts.push(runs.map((r) => (r.length >= 3 ? `${PROMO_DAY_LABELS[r[0]]}–${PROMO_DAY_LABELS[r[r.length - 1]]}` : r.map((d) => PROMO_DAY_LABELS[d]).join(', '))).join(', '))
  }
  if (p.time_from || p.time_to) parts.push(`mulai main ${p.time_from ?? '00:00'}–${p.time_to ?? '24:00'}`)
  if (p.start_date && p.end_date) parts.push(`${dayMonth(p.start_date)} – ${dayMonth(p.end_date)}`)
  else if (p.end_date) parts.push(`sampai ${dayMonth(p.end_date)}`)
  else if (p.start_date) parts.push(`mulai ${dayMonth(p.start_date)}`)
  return parts.length ? parts.join(', ') : 'Setiap hari'
}

export type PromoStatus =
  | { live: true; until: string | null }
  | { live: false; label: string }

/**
 * Apakah promo sedang berlaku sekarang (hari, jam, periode), dan kalau belum, kapan mulai berlaku lagi.
 * Tidak melihat ruangan/paket, hanya jadwalnya.
 */
export function promoStatus(p: Promo, now: Clock): PromoStatus {
  const from = toMin(p.time_from) ?? 0
  const to = toMin(p.time_to) ?? 1440
  const first = p.start_date && p.start_date > now.date ? p.start_date : now.date
  for (let i = 0; i < 14; i++) {
    const date = addDays(first, i)
    if (p.end_date && date > p.end_date) break
    if (p.days.length > 0 && p.days.length < 7 && !p.days.includes(dowOf(date))) continue
    if (date === now.date) {
      if (now.minutes >= to) continue
      if (now.minutes >= from) return { live: true, until: p.time_to && to < 1440 ? p.time_to : null }
    }
    const diff = Math.round((Date.parse(date + 'T00:00:00Z') - Date.parse(now.date + 'T00:00:00Z')) / 86400000)
    const when = diff === 0 ? 'hari ini' : diff === 1 ? 'besok' : diff < 7 ? DAY_FULL[dowOf(date)] : `${dayMonth(date)}`
    return { live: false, label: `Mulai ${when}${from > 0 ? ` jam ${p.time_from}` : ''}` }
  }
  return { live: false, label: 'Belum berlaku' }
}
