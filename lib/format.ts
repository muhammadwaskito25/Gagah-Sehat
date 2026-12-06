import { addDays, dowOf, DAY_NAMES, minToHHMM } from './slots'

export const rupiah = (n: number): string => 'Rp' + Math.round(n).toLocaleString('id-ID')

export const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

export const dateLong = (date: string): string => {
  const [y, m, d] = date.split('-').map(Number)
  return `${DAY_NAMES[dowOf(date)]}, ${d} ${MONTHS[m - 1]} ${y}`
}
export const dateShort = (date: string): string => {
  const [, m, d] = date.split('-').map(Number)
  return `${DAY_NAMES[dowOf(date)].slice(0, 3)}, ${d} ${MONTHS[m - 1].slice(0, 3)}`
}
export const timeRange = (start: number, end: number): string => `${minToHHMM(start)} – ${minToHHMM(end)}`

export const durationLabel = (mins: number): string => {
  const h = Math.floor(mins / 60)
  const m = mins % 60
  if (h && m) return `${h} jam ${m} menit`
  if (h) return `${h} jam`
  return `${m} menit`
}

export const relativeDayLabel = (date: string, today: string): string => {
  if (date === today) return 'Hari ini'
  if (date === addDays(today, 1)) return 'Besok'
  return dateShort(date)
}

/** Nomor internasional 628xx -> 08xx untuk ditampilkan */
export const phoneDisplay = (p: string): string => (p.startsWith('62') ? '0' + p.slice(2) : p)
/** Sembunyikan sebagian nomor di tampilan publik */
export const phoneMasked = (p: string): string => {
  const d = phoneDisplay(p)
  return d.length > 6 ? d.slice(0, 4) + '••••' + d.slice(-3) : d
}

export const waLink = (number: string, text?: string): string => {
  let d = number.replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`
}
