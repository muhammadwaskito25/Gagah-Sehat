import { DEFAULT_PACKAGES, DEFAULT_ROOM, DEFAULT_SETTINGS } from '../defaults'
import { addDays, nowIn } from '../slots'
import type { Booking, Pkg, Promo, Room, Settings, Staff } from '../types'
import { hashPasswordSync } from './password'
import { SlotTakenError, stripStaff, type NewBooking, type Store } from './store'

interface Mem {
  settings: Settings
  rooms: Room[]
  packages: Pkg[]
  bookings: Booking[]
  staff: Staff[]
  promos: Promo[]
}

const g = globalThis as unknown as { __prMem?: Mem }
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
const nowIso = () => new Date().toISOString()
/** Buang kunci bernilai undefined supaya tidak menimpa nilai bawaan (id baru, dll). */
const defined = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T

function seed(): Mem {
  const settings = structuredClone(DEFAULT_SETTINGS)
  settings.address = 'Jl. Contoh No. 1, Yogyakarta'
  settings.whatsapp = '081234567890'
  const room: Room = { id: 'room-1', ...DEFAULT_ROOM }
  const packages: Pkg[] = DEFAULT_PACKAGES.map((p, i) => ({ id: `pkg-${i + 1}`, ...p }))
  const today = nowIn(settings.timezone).date
  const mk = (date: string, start: number, end: number, name: string, status: Booking['status'], src: Booking['source'], pkg: Pkg): Booking => ({
    id: uid(), code: Math.random().toString(36).slice(2, 8).toUpperCase(), room_id: room.id, package_id: pkg.id, package_name: pkg.name,
    customer_name: name, phone: '62812' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0'), pax: 4, date, start_min: start, end_min: end,
    status, source: src, price: pkg.price, extra_mins: 0, extra_price: 0, discount: 0, paid: status === 'done', pay_method: status === 'done' ? 'cash' : null,
    paid_amount: status === 'done' ? pkg.price : 0, paid_at: status === 'done' ? nowIso() : null, notes: '', cancel_reason: '', created_at: nowIso(),
  })
  const bookings = [
    mk(today, 13 * 60, 15 * 60, 'Dimas', 'done', 'online', packages[1]),
    mk(today, 16 * 60, 18 * 60, 'Nadia & teman', 'booked', 'online', packages[1]),
    mk(today, 19 * 60, 22 * 60, 'Reza', 'booked', 'walkin', packages[2]),
    mk(addDays(today, 1), 15 * 60, 16 * 60, 'Salsa', 'booked', 'online', packages[0]),
  ]
  const staff: Staff[] = [
    { id: 'st-admin', username: 'admin', name: 'Owner (demo)', role: 'admin', password_hash: hashPasswordSync('admin123'), is_active: true, created_at: nowIso() },
    { id: 'st-kasir', username: 'kasir', name: 'Kasir (demo)', role: 'cashier', password_hash: hashPasswordSync('kasir123'), is_active: true, created_at: nowIso() },
  ]
  return { settings, rooms: [room], packages, bookings, staff, promos: [] }
}

export function createMemoryStore(): Store {
  const m = (g.__prMem ??= seed())
  const clone = <T,>(v: T): T => structuredClone(v)
  return {
    kind: 'memory',
    async getSettings() { return clone(m.settings) },
    async saveSettings(patch) { m.settings = { ...m.settings, ...patch }; return clone(m.settings) },
    async uploadPhoto(bytes, contentType) { return `data:${contentType};base64,${Buffer.from(bytes).toString('base64')}` },
    async removePhoto() {},
    async listRooms() { return clone([...m.rooms].sort((a, b) => a.sort - b.sort)) },
    async saveRoom(raw) {
      const r = defined(raw)
      const i = r.id ? m.rooms.findIndex((x) => x.id === r.id) : -1
      if (i >= 0) { m.rooms[i] = { ...m.rooms[i], ...r } as Room; return clone(m.rooms[i]) }
      const room: Room = { id: uid(), description: '', features: [], capacity: 10, is_active: true, sort: m.rooms.length + 1, ...r }
      m.rooms.push(room)
      return clone(room)
    },
    async listPromos() { return clone(m.promos) },
    async savePromo(raw) {
      const p = defined(raw)
      const i = p.id ? m.promos.findIndex((x) => x.id === p.id) : -1
      if (i >= 0) { m.promos[i] = { ...m.promos[i], ...p } as Promo; return clone(m.promos[i]) }
      const promo: Promo = { id: uid(), description: '', discount_type: 'percent', discount_value: 10, max_discount: null, days: [], time_from: null, time_to: null, start_date: null, end_date: null, room_ids: [], package_ids: [], is_active: true, ...p }
      m.promos.push(promo)
      return clone(promo)
    },
    async deletePromo(id) { m.promos = m.promos.filter((p) => p.id !== id) },
    async countRoomBookings(id) { return m.bookings.filter((b) => b.room_id === id).length },
    async deleteRoom(id) {
      m.rooms = m.rooms.filter((r) => r.id !== id)
      m.packages = m.packages.filter((p) => p.room_id !== id)
    },
    async listPackages() { return clone([...m.packages].sort((a, b) => a.sort - b.sort)) },
    async savePackage(raw) {
      const p = defined(raw)
      const i = p.id ? m.packages.findIndex((x) => x.id === p.id) : -1
      if (i >= 0) { m.packages[i] = { ...m.packages[i], ...p } as Pkg; return clone(m.packages[i]) }
      const pkg: Pkg = { id: uid(), description: '', duration_mins: 60, price: 0, is_active: true, online_bookable: true, sort: m.packages.length + 1, ...p }
      m.packages.push(pkg)
      return clone(pkg)
    },
    async deletePackage(id) { m.packages = m.packages.filter((p) => p.id !== id) },
    async bookingsOnDate(date) { return clone(m.bookings.filter((b) => b.date === date).sort((a, b) => a.start_min - b.start_min)) },
    async bookingsBetween(from, to) {
      return clone(m.bookings.filter((b) => b.date >= from && b.date <= to).sort((a, b) => (a.date + String(a.start_min).padStart(4, '0')).localeCompare(b.date + String(b.start_min).padStart(4, '0'))))
    },
    async bookingsByPhone(phone, fromDate) {
      return clone(m.bookings.filter((b) => b.phone === phone && b.date >= fromDate).sort((a, b) => a.date.localeCompare(b.date) || a.start_min - b.start_min))
    },
    async getBooking(id) { const b = m.bookings.find((x) => x.id === id); return b ? clone(b) : null },
    async getBookingByCode(code) { const b = m.bookings.find((x) => x.code === code.toUpperCase()); return b ? clone(b) : null },
    async insertBooking(nb: NewBooking) {
      const active = nb.status === 'booked' || nb.status === 'playing'
      if (active && m.bookings.some((x) => x.room_id === nb.room_id && x.date === nb.date && (x.status === 'booked' || x.status === 'playing') && nb.start_min < x.end_min && nb.end_min > x.start_min)) {
        throw new SlotTakenError()
      }
      let code = nb.code
      while (m.bookings.some((x) => x.code === code)) code = Math.random().toString(36).slice(2, 8).toUpperCase()
      const b: Booking = { ...nb, code, id: uid(), created_at: nowIso() }
      m.bookings.push(b)
      return clone(b)
    },
    async updateBooking(id, patch) {
      const i = m.bookings.findIndex((x) => x.id === id)
      if (i < 0) throw new Error('Booking tidak ditemukan')
      const next = { ...m.bookings[i], ...patch, id }
      const active = next.status === 'booked' || next.status === 'playing'
      if (active && m.bookings.some((x) => x.id !== id && x.room_id === next.room_id && x.date === next.date && (x.status === 'booked' || x.status === 'playing') && next.start_min < x.end_min && next.end_min > x.start_min)) {
        throw new SlotTakenError()
      }
      m.bookings[i] = next
      return clone(next)
    },
    async listStaff() { return m.staff.map(stripStaff) },
    async countStaff() { return m.staff.length },
    async getStaffById(id) { const s = m.staff.find((x) => x.id === id); return s ? clone(s) : null },
    async getStaffByUsername(u) { const s = m.staff.find((x) => x.username === u.toLowerCase()); return s ? clone(s) : null },
    async insertStaff(s) {
      if (m.staff.some((x) => x.username === s.username)) throw new Error('Username sudah dipakai')
      const st: Staff = { ...s, id: uid(), created_at: nowIso() }
      m.staff.push(st)
      return clone(st)
    },
    async updateStaff(id, patch) {
      const i = m.staff.findIndex((x) => x.id === id)
      if (i < 0) throw new Error('Staf tidak ditemukan')
      m.staff[i] = { ...m.staff[i], ...patch, id }
      return clone(m.staff[i])
    },
  }
}
