'use server'

import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { requireStaffAction } from '@/lib/server/auth'
import { activeRooms, isDateString, pickRoom, promoPricing } from '@/lib/server/booking'
import { packagesForRoom } from '@/lib/rooms'
import { hashPasswordSync, verifyPasswordSync } from '@/lib/server/password'
import { getStore } from '@/lib/server/store'
import { SESSION_COOKIE, SESSION_TTL_SECONDS, signSession } from '@/lib/session'
import { addDays, hasConflict, hhmmToMin, isClosedDay, dowOf, nowIn, normalizePhone, makeCode, type Clock } from '@/lib/slots'
import { ACTIVE_STATUSES, bookingTotal, type Booking, type BookingStatus, type PayMethod, type Pkg, type Promo, type Role, type Room, type Settings } from '@/lib/types'
import { guard, UserError, type Res } from './common'

/* ───────────── Masuk / keluar ───────────── */

const attempts = new Map<string, { n: number; first: number }>()
function throttle(key: string) {
  const now = Date.now()
  const a = attempts.get(key)
  if (!a || now - a.first > 10 * 60_000) attempts.set(key, { n: 1, first: now })
  else if (++a.n > 8) throw new UserError('Terlalu banyak percobaan. Coba lagi 10 menit lagi.')
}

export async function loginAction(username: string, password: string): Promise<Res<{ role: Role }>> {
  return guard(async () => {
    const u = String(username ?? '').trim().toLowerCase()
    const p = String(password ?? '')
    if (!u || !p) throw new UserError('Isi username dan password.')
    throttle(u)
    const store = await getStore()

    let staff = await store.getStaffByUsername(u)
    // Pertama kali: kalau belum ada staf sama sekali, admin awal dibuat dari ADMIN_USERNAME/ADMIN_PASSWORD
    if (!staff && (await store.countStaff()) === 0) {
      const bu = (process.env.ADMIN_USERNAME ?? '').trim().toLowerCase()
      const bp = process.env.ADMIN_PASSWORD ?? ''
      if (bu && bp && u === bu && p === bp) {
        staff = await store.insertStaff({ username: bu, name: 'Owner', role: 'admin', password_hash: hashPasswordSync(bp), is_active: true })
      }
    }
    if (!staff || !staff.is_active || !verifyPasswordSync(p, staff.password_hash)) throw new UserError('Username atau password salah.')

    const token = await signSession({ sid: staff.id, role: staff.role, name: staff.name, exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS })
    if (!token) throw new UserError('SESSION_SECRET belum diatur di server (minimal 16 karakter).')
    ;(await cookies()).set(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SESSION_TTL_SECONDS })
    attempts.delete(u)
    return { role: staff.role }
  })
}

export async function logoutAction(): Promise<void> {
  ;(await cookies()).delete(SESSION_COOKIE)
  redirect('/login')
}

/* ───────────── Kasir ───────────── */

export interface KasirData {
  now: Clock
  settings: Settings
  rooms: Room[]
  packages: Pkg[]
  bookings: Booking[]
  upcoming: Booking[] // 1–14 hari ke depan yang masih aktif
  /** Promo aktif, untuk pratinjau harga walk-in. Harga akhir tetap dihitung server. */
  promos: Promo[]
}

export async function kasirLoadAction(date?: string): Promise<Res<KasirData>> {
  return guard(async () => {
    await requireStaffAction()
    const store = await getStore()
    const settings = await store.getSettings()
    const now = nowIn(settings.timezone)
    const d = date && isDateString(date) ? date : now.date
    const [rooms, packages, bookings, upcoming, promos] = await Promise.all([
      activeRooms(store),
      store.listPackages(),
      store.bookingsOnDate(d),
      store.bookingsBetween(addDays(now.date, 1), addDays(now.date, 14)),
      store.listPromos(),
    ])
    return { now, settings, rooms, packages: packages.filter((p) => p.is_active), bookings, upcoming: upcoming.filter((b) => b.status === 'booked'), promos: promos.filter((p) => p.is_active) }
  })
}

const STATUS_FLOW: Record<BookingStatus, BookingStatus[]> = {
  booked: ['playing', 'cancelled', 'no_show', 'done'],
  playing: ['done', 'booked', 'cancelled'],
  done: ['playing'],
  cancelled: ['booked'],
  no_show: ['booked'],
}

export async function setBookingStatusAction(id: string, status: BookingStatus, reason?: string): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction()
    const store = await getStore()
    const b = await store.getBooking(id)
    if (!b) throw new UserError('Booking tidak ditemukan.')
    if (!STATUS_FLOW[b.status].includes(status)) throw new UserError('Perubahan status itu tidak diizinkan.')
    const patch: Partial<Booking> = { status }
    if (status === 'cancelled') patch.cancel_reason = (reason ?? 'Dibatalkan kasir').slice(0, 120)
    return store.updateBooking(id, patch)
  })
}

export interface WalkinInput {
  roomId?: string
  packageId: string
  startMin: number
  name: string
  phone: string
  pax: number
  startNow: boolean
}

export async function createWalkinAction(input: WalkinInput): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction()
    const store = await getStore()
    const settings = await store.getSettings()
    const room = pickRoom(await activeRooms(store), input.roomId)
    if (!room) throw new UserError('Belum ada ruangan aktif.')
    const pkg = packagesForRoom(await store.listPackages(), room.id).find((p) => p.id === input.packageId && p.is_active)
    if (!pkg) throw new UserError('Paket tidak ditemukan.')
    const now = nowIn(settings.timezone)

    const name = String(input.name ?? '').trim().replace(/\s+/g, ' ') || 'Walk-in'
    if (name.length > 60) throw new UserError('Nama terlalu panjang.')
    const phoneRaw = String(input.phone ?? '').trim()
    const phone = phoneRaw ? normalizePhone(phoneRaw) : ''
    if (phone === null) throw new UserError('Nomor WhatsApp belum benar (boleh dikosongkan).')
    const pax = Math.floor(Number(input.pax)) || 1
    if (pax < 1 || pax > room.capacity) throw new UserError(`Jumlah orang 1–${room.capacity}.`)

    const start = input.startNow ? Math.floor(now.minutes / 5) * 5 : Math.floor(Number(input.startMin))
    if (!(start >= 0 && start < 1440)) throw new UserError('Jam mulai tidak valid.')
    if (!input.startNow && start < now.minutes - 5) throw new UserError('Jam mulai sudah lewat. Pakai "Mulai sekarang".')
    const end = start + pkg.duration_mins
    if (isClosedDay(settings, now.date)) throw new UserError('Hari ini sedang tutup (libur).')
    const close = Math.min(hhmmToMin(settings.hours[String(dowOf(now.date))].to), 1440)
    if (end > close) throw new UserError('Durasi paket melewati jam tutup. Pilih paket lebih pendek.')

    const day = await store.bookingsOnDate(now.date)
    const occ = day.filter((b) => b.room_id === room.id && ACTIVE_STATUSES.includes(b.status))
    if (hasConflict(start, end, occ, 0)) throw new UserError('Jam itu bentrok dengan booking lain. Lihat jadwal hari ini.')

    // Promo dihitung dari jam mulai sesi ini; kasir tidak perlu memasukkannya manual
    const pricing = promoPricing((await store.listPromos()).filter((p) => p.is_active), { roomId: room.id, packageId: pkg.id, date: now.date, startMin: start, mins: pkg.duration_mins }, pkg.price)
    return store.insertBooking({
      code: makeCode(), room_id: room.id, package_id: pkg.id, package_name: pkg.name, customer_name: name, phone: phone || '', pax,
      date: now.date, start_min: start, end_min: end, status: input.startNow ? 'playing' : 'booked', source: 'walkin',
      price: pricing.price, ...pricing.fields, extra_mins: 0, extra_price: 0, discount: 0, paid: false, pay_method: null, paid_amount: 0, paid_at: null, notes: '', cancel_reason: '',
    })
  })
}

export async function payBookingAction(id: string, method: PayMethod, discount: number): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction()
    if (!['cash', 'qris', 'debit', 'transfer'].includes(method)) throw new UserError('Metode bayar tidak valid.')
    const store = await getStore()
    const b = await store.getBooking(id)
    if (!b) throw new UserError('Booking tidak ditemukan.')
    if (b.status === 'cancelled' || b.status === 'no_show') throw new UserError('Booking ini sudah batal.')
    const disc = Math.max(0, Math.min(Math.floor(Number(discount) || 0), b.price + b.extra_price))
    const total = bookingTotal({ ...b, discount: disc })
    return store.updateBooking(id, { paid: true, pay_method: method, discount: disc, paid_amount: total, paid_at: new Date().toISOString() })
  })
}

export async function unpayBookingAction(id: string): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return (await getStore()).updateBooking(id, { paid: false, pay_method: null, paid_amount: 0, paid_at: null })
  })
}

/** Tambah durasi saat pelanggan mau main lebih lama. Harga mengikuti tarif per jam paketnya. */
export async function extendBookingAction(id: string, mins: number): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction()
    const add = Math.floor(Number(mins))
    if (![15, 30, 60, 120].includes(add)) throw new UserError('Pilih tambahan 15, 30, 60, atau 120 menit.')
    const store = await getStore()
    const b = await store.getBooking(id)
    if (!b) throw new UserError('Booking tidak ditemukan.')
    if (b.status !== 'playing' && b.status !== 'booked') throw new UserError('Hanya booking aktif yang bisa diperpanjang.')
    if (b.paid) throw new UserError('Booking sudah dibayar. Batalkan pembayaran dulu (admin) atau buat sesi baru.')
    const settings = await store.getSettings()
    const baseMins = b.end_min - b.start_min - b.extra_mins
    // Tambahan durasi memakai tarif normal paket, bukan harga promo
    const perMin = baseMins > 0 ? (b.price + (b.promo_discount ?? 0)) / baseMins : 0
    const extraPrice = Math.round((perMin * add) / 500) * 500
    const end = b.end_min + add
    const close = Math.min(hhmmToMin(settings.hours[String(dowOf(b.date))]?.to ?? '24:00'), 1440)
    if (end > close) throw new UserError('Perpanjangan melewati jam tutup.')
    const others = (await store.bookingsOnDate(b.date)).filter((x) => x.id !== b.id && x.room_id === b.room_id && ACTIVE_STATUSES.includes(x.status))
    if (hasConflict(b.start_min, end, others, settings.buffer_mins)) throw new UserError('Bentrok dengan booking berikutnya. Tidak bisa diperpanjang.')
    return store.updateBooking(id, { end_min: end, extra_mins: b.extra_mins + add, extra_price: b.extra_price + extraPrice })
  })
}

export async function updateBookingNotesAction(id: string, notes: string): Promise<Res<Booking>> {
  return guard(async () => {
    await requireStaffAction()
    return (await getStore()).updateBooking(id, { notes: String(notes ?? '').slice(0, 200) })
  })
}

