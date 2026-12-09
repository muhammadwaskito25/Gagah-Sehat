import type { Pkg } from './types'

const toMin = (t: string | null | undefined): number | null => {
  if (!t) return null
  const [h, m] = t.split(':')
  return Number(h) * 60 + Number(m || 0)
}

export const hasWindow = (p: Pick<Pkg, 'time_from' | 'time_to'>): boolean => !!(p.time_from || p.time_to)

/** Paket boleh dipakai untuk sesi yang mulai pada startMin? Paket tanpa jam selalu boleh. */
export function packageOpenAt(p: Pick<Pkg, 'time_from' | 'time_to'>, startMin: number): boolean {
  const from = toMin(p.time_from)
  const to = toMin(p.time_to)
  if (from !== null && startMin < from) return false
  if (to !== null && startMin >= to) return false
  return true
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

export interface DurationQuote {
  mins: number
  /** Harga normal (sebelum promo): kombinasi paket termurah untuk durasi ini. */
  price: number
  /** Paket-paket yang dipakai, mis. [3 Jam, 1 Jam] untuk 4 jam. */
  parts: Pkg[]
  /** Paket terpanjang di kombinasi, dipakai sebagai paket induk booking. */
  anchor: Pkg
  /** Rincian singkat, mis. "2 × 1 Jam" atau "3 Jam + 1 Jam". */
  breakdown: string
  /** Hemat dibanding membeli paket terpendek berulang-ulang. 0 kalau tidak ada. */
  saving: number
}

/** Kelipatan durasi yang bisa dipilih pelanggan = paket terpendek (mis. 60 menit). */
export function stepOf(pkgs: Pkg[]): number {
  return pkgs.length ? Math.min(...pkgs.map((p) => p.duration_mins)) : 60
}

/** Durasi terpanjang yang boleh dipilih: paket terpanjang, atau 8 langkah, mana yang lebih besar (maks 12 jam). */
export function maxMinsOf(pkgs: Pkg[]): number {
  const step = stepOf(pkgs)
  const longest = pkgs.length ? Math.max(...pkgs.map((p) => p.duration_mins)) : step
  return Math.min(720, Math.max(longest, step * 8))
}

/**
 * Harga untuk durasi bebas: kombinasi paket termurah yang pas jumlah menitnya.
 * Contoh paket 1 jam Rp50.000 dan 3 jam Rp120.000: 2 jam = Rp100.000, 4 jam = Rp170.000.
 * Seri harga: pilih yang paketnya lebih sedikit.
 * Paket yang dibatasi jam hanya ikut dihitung kalau jam mulai sesi (startMin) ada di jamnya.
 */
export function quoteDuration(pkgs: Pkg[], mins: number, startMin?: number | null): DurationQuote | null {
  if (startMin === undefined || startMin === null) {
    // Jam mulai belum dipilih: pakai paket tanpa batas jam dulu. Kalau durasi itu hanya bisa lewat paket berjam, pakai semuanya.
    return quoteFrom(pkgs.filter((p) => !hasWindow(p)), mins) ?? quoteFrom(pkgs, mins)
  }
  return quoteFrom(pkgs.filter((p) => packageOpenAt(p, startMin)), mins)
}

function quoteFrom(pkgs: Pkg[], mins: number): DurationQuote | null {
  const list = pkgs.filter((p) => p.duration_mins > 0).sort((a, b) => b.duration_mins - a.duration_mins)
  if (list.length === 0 || !(mins > 0)) return null
  const g = list.reduce((a, p) => gcd(a, p.duration_mins), 0)
  if (!g || mins % g !== 0) return null
  const n = mins / g
  const best = new Array<number>(n + 1).fill(Infinity)
  const via = new Array<number>(n + 1).fill(-1)
  best[0] = 0
  for (let i = 1; i <= n; i++) {
    for (let j = 0; j < list.length; j++) {
      const u = list[j].duration_mins / g
      if (u <= i && best[i - u] + list[j].price < best[i]) {
        best[i] = best[i - u] + list[j].price
        via[i] = j
      }
    }
  }
  if (!Number.isFinite(best[n])) return null
  const parts: Pkg[] = []
  for (let i = n; i > 0; i -= list[via[i]].duration_mins / g) parts.push(list[via[i]])
  parts.sort((a, b) => b.duration_mins - a.duration_mins)
  const counts = new Map<string, { p: Pkg; c: number }>()
  for (const p of parts) counts.set(p.id, { p, c: (counts.get(p.id)?.c ?? 0) + 1 })
  const breakdown = [...counts.values()].map(({ p, c }) => (c > 1 ? `${c} × ${p.name}` : p.name)).join(' + ')
  const shortest = [...list].sort((a, b) => a.duration_mins - b.duration_mins || a.price - b.price)[0]
  const naive = (mins / shortest.duration_mins) * shortest.price
  return { mins, price: best[n], parts, anchor: parts[0], breakdown, saving: Math.max(0, Math.round(naive - best[n])) }
}
