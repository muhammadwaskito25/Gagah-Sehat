/**
 * Logika jadwal murni (tanpa database): dipakai server untuk validasi dan UI untuk tampilan.
 * Waktu disimpan sebagai tanggal "YYYY-MM-DD" + menit sejak 00:00 di zona waktu tempat.
 */
import type { Booking, Settings } from './types'

export const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']

export const hhmmToMin = (s: string): number => {
  const [h, m] = s.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}
export const minToHHMM = (m: number): string =>
  `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

export const dowOf = (date: string): number => {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay()
}
export const addDays = (date: string, n: number): string => {
  const [y, m, d] = date.split('-').map(Number)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(t.getUTCDate()).padStart(2, '0')}`
}
export const daysBetween = (a: string, b: string): number => {
  const pa = a.split('-').map(Number)
  const pb = b.split('-').map(Number)
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000)
}

export interface Clock {
  date: string
  minutes: number
}
/** "Sekarang" menurut zona waktu tempat (bukan zona server). */
export function nowIn(tz: string, now: Date = new Date()): Clock {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now)
  const g = (t: string) => parts.find((p) => p.type === t)!.value
  return { date: `${g('year')}-${g('month')}-${g('day')}`, minutes: Number(g('hour')) * 60 + Number(g('minute')) }
}

export interface Slot {
  start_min: number
  end_min: number
  label: string
  available: boolean
  reason?: 'past' | 'full' | 'closed'
}

export type Occupied = Pick<Booking, 'start_min' | 'end_min'>

export function isClosedDay(settings: Settings, date: string): boolean {
  const h = settings.hours[String(dowOf(date))]
  return !h || !h.open || settings.closed_dates.includes(date)
}

export function hasConflict(start: number, end: number, occupied: Occupied[], buffer: number): boolean {
  return occupied.some((o) => start < o.end_min + buffer && end > o.start_min - buffer)
}

/** Semua jam mulai pada `date` untuk paket berdurasi `durationMins`, ditandai tersedia atau tidak. */
export function computeSlots(opts: {
  date: string
  now: Clock
  settings: Settings
  durationMins: number
  occupied: Occupied[]
}): Slot[] {
  const { date, now, settings, durationMins, occupied } = opts
  if (isClosedDay(settings, date)) return []
  if (date < now.date || daysBetween(now.date, date) > settings.max_advance_days) return []
  const hours = settings.hours[String(dowOf(date))]
  const open = hhmmToMin(hours.from)
  const close = Math.min(hhmmToMin(hours.to), 24 * 60)
  const step = Math.max(15, settings.slot_interval_mins)
  const out: Slot[] = []
  for (let s = open; s + durationMins <= close; s += step) {
    const e = s + durationMins
    let available = true
    let reason: Slot['reason']
    if (date === now.date && s < now.minutes + settings.min_notice_mins) {
      available = false
      reason = 'past'
    } else if (hasConflict(s, e, occupied, settings.buffer_mins)) {
      available = false
      reason = 'full'
    }
    out.push({ start_min: s, end_min: e, label: minToHHMM(s), available, reason })
  }
  return out
}

/** Menit tersisa sampai mulai (negatif kalau sudah lewat). */
export function minutesUntilStart(b: Pick<Booking, 'date' | 'start_min'>, now: Clock): number {
  return daysBetween(now.date, b.date) * 1440 + b.start_min - now.minutes
}

export function canCancel(b: Pick<Booking, 'date' | 'start_min' | 'status'>, now: Clock, cancelBeforeMins: number): boolean {
  return b.status === 'booked' && minutesUntilStart(b, now) >= cancelBeforeMins
}

const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789' // tanpa I, L, O, 0, 1
export function makeCode(len = 6, rand: () => number = Math.random): string {
  let s = ''
  for (let i = 0; i < len; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)]
  return s
}

/** 08xx / +62 8xx / 62 8xx -> 628xx. Null kalau bukan nomor HP Indonesia yang wajar. */
export function normalizePhone(raw: string): string | null {
  let d = raw.replace(/[^0-9]/g, '')
  if (d.startsWith('0')) d = '62' + d.slice(1)
  else if (d.startsWith('8')) d = '62' + d
  return /^628\d{8,12}$/.test(d) ? d : null
}
