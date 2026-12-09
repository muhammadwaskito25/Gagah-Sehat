'use server'

import { requireStaffAction } from '@/lib/server/auth'
import { isDateString } from '@/lib/server/booking'
import { hashPasswordSync } from '@/lib/server/password'
import { DEFAULT_SETTINGS } from '@/lib/defaults'
import { isFirst, storedPhotos } from '@/lib/rooms'
import { getStore, type Store } from '@/lib/server/store'
import { addDays, dowOf, hhmmToMin, nowIn } from '@/lib/slots'
import { ACTIVE_STATUSES, bookingTotal, type Booking, type DayHours, type PayMethod, type Pkg, type Promo, type PublicStaff, type Role, type Room, type Settings } from '@/lib/types'
import { guard, UserError, type Res } from './common'

/* ───────────── Laporan & dashboard ───────────── */

export interface DayStat {
  date: string
  revenue: number
  bookings: number
  booked_mins: number
  open_mins: number
}
export interface Report {
  from: string
  to: string
  revenue: number
  paid_count: number
  by_method: Record<PayMethod, number>
  by_source: { online: number; walkin: number }
  by_status: Record<string, number>
  days: DayStat[]
  top_packages: { name: string; count: number; revenue: number }[]
  unpaid_done: number // sesi selesai tapi belum tercatat bayar
  bookings: Booking[]
}

const dayOpenMins = (s: Settings, date: string): number => {
  const h = s.hours[String(dowOf(date))]
  if (!h?.open || s.closed_dates.includes(date)) return 0
  return Math.max(0, Math.min(hhmmToMin(h.to), 1440) - hhmmToMin(h.from))
}

export async function reportAction(from: string, to: string): Promise<Res<Report>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    if (!isDateString(from) || !isDateString(to) || from > to) throw new UserError('Rentang tanggal tidak valid.')
    const store = await getStore()
    const settings = await store.getSettings()
    const all = await store.bookingsBetween(from, to)

    const by_method: Record<PayMethod, number> = { cash: 0, qris: 0, debit: 0, transfer: 0 }
    const by_source = { online: 0, walkin: 0 }
    const by_status: Record<string, number> = {}
    const pk = new Map<string, { count: number; revenue: number }>()
    const dayMap = new Map<string, DayStat>()
    for (let d = from, i = 0; d <= to && i < 400; d = addDays(d, 1), i++) {
      dayMap.set(d, { date: d, revenue: 0, bookings: 0, booked_mins: 0, open_mins: dayOpenMins(settings, d) })
    }
    let revenue = 0
    let paid_count = 0
    let unpaid_done = 0
    for (const b of all) {
      by_status[b.status] = (by_status[b.status] ?? 0) + 1
      const ds = dayMap.get(b.date)
      if (ACTIVE_STATUSES.includes(b.status) || b.status === 'done') {
        by_source[b.source]++
        if (ds) {
          ds.bookings++
          ds.booked_mins += b.end_min - b.start_min
        }
      }
      if (b.paid) {
        const amt = b.paid_amount || bookingTotal(b)
        revenue += amt
        paid_count++
        if (b.pay_method) by_method[b.pay_method] += amt
        if (ds) ds.revenue += amt
        const e = pk.get(b.package_name) ?? { count: 0, revenue: 0 }
        e.count++
        e.revenue += amt
        pk.set(b.package_name, e)
      } else if (b.status === 'done') unpaid_done++
    }
    return {
      from, to, revenue, paid_count, by_method, by_source, by_status,
      days: [...dayMap.values()],
      top_packages: [...pk.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue),
      unpaid_done,
      bookings: all,
    }
  })
}

export async function todayAction(): Promise<Res<string>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return nowIn((await (await getStore()).getSettings()).timezone).date
  })
}

/* ───────────── Promo berjadwal ───────────── */


export async function listPromosAdminAction(): Promise<Res<Promo[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return (await getStore()).listPromos()
  })
}

export async function savePromoAction(p: Partial<Promo> & { name: string }): Promise<Res<Promo>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const store = await getStore()
    const name = String(p.name ?? '').trim()
    if (!name || name.length > 40) throw new UserError('Nama promo 1–40 karakter.')
    const type = p.discount_type === 'fixed' ? 'fixed' : 'percent'
    const value = Math.floor(Number(p.discount_value))
    if (type === 'percent' && !(value >= 1 && value <= 100)) throw new UserError('Diskon persen 1–100.')
    if (type === 'fixed' && !(value >= 1 && value <= 1_000_000)) throw new UserError('Potongan rupiah 1–1.000.000.')
    let max: number | null = null
    if (type === 'percent' && p.max_discount !== null && p.max_discount !== undefined && String(p.max_discount) !== '') {
      max = Math.floor(Number(p.max_discount))
      if (!(max >= 1 && max <= 1_000_000)) throw new UserError('Batas potongan 1–1.000.000, atau kosongkan.')
    }
    const days = Array.from(new Set((p.days ?? []).map(Number))).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort()
    const time_from = p.time_from ? String(p.time_from) : null
    const time_to = p.time_to ? String(p.time_to) : null
    if ((time_from && !HHMM.test(time_from)) || (time_to && !HHMM.test(time_to))) throw new UserError('Format jam tidak valid.')
    if (time_from && time_to && hhmmToMin(time_to) <= hhmmToMin(time_from)) throw new UserError('Jam selesai harus setelah jam mulai.')
    const start_date = p.start_date ? String(p.start_date) : null
    const end_date = p.end_date ? String(p.end_date) : null
    if ((start_date && !isDateString(start_date)) || (end_date && !isDateString(end_date))) throw new UserError('Tanggal tidak valid.')
    if (start_date && end_date && end_date < start_date) throw new UserError('Tanggal akhir tidak boleh sebelum tanggal mulai.')
    const [rooms, packages, existing] = await Promise.all([store.listRooms(), store.listPackages(), store.listPromos()])
    const room_ids = Array.from(new Set((p.room_ids ?? []).map(String)))
    const package_ids = Array.from(new Set((p.package_ids ?? []).map(String)))
    if (room_ids.some((id) => !rooms.some((r) => r.id === id))) throw new UserError('Ada ruangan yang tidak ditemukan.')
    if (package_ids.some((id) => !packages.some((x) => x.id === id))) throw new UserError('Ada paket yang tidak ditemukan.')
    if (!p.id && existing.length >= 50) throw new UserError('Maksimal 50 promo. Hapus yang sudah tidak dipakai.')
    return store.savePromo({
      id: p.id, name, description: String(p.description ?? '').trim().slice(0, 140), discount_type: type, discount_value: value, max_discount: max, per_hour: type === 'fixed' && p.per_hour === true,
      days, time_from, time_to, start_date, end_date, room_ids, package_ids, is_active: p.is_active !== false,
    })
  })
}

export async function deletePromoAction(id: string): Promise<Res> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    await (await getStore()).deletePromo(String(id))
    return undefined
  })
}

/* ───────────── Paket & ruangan ───────────── */

export async function listPackagesAdminAction(): Promise<Res<Pkg[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return (await getStore()).listPackages()
  })
}

export async function savePackageAction(p: Partial<Pkg> & { name: string }): Promise<Res<Pkg>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const name = String(p.name ?? '').trim()
    if (!name || name.length > 40) throw new UserError('Nama paket 1–40 karakter.')
    const duration = Math.floor(Number(p.duration_mins))
    if (!(duration >= 15 && duration <= 720)) throw new UserError('Durasi 15 menit sampai 12 jam.')
    const price = Math.floor(Number(p.price))
    if (!(price >= 0 && price <= 50_000_000)) throw new UserError('Harga tidak valid.')
    const store = await getStore()
    const next: Partial<Pkg> & { name: string } = {
      id: p.id, name, description: String(p.description ?? '').slice(0, 140), duration_mins: duration, price,
      is_active: p.is_active !== false, online_bookable: p.online_bookable !== false, sort: Math.floor(Number(p.sort)) || 1,
    }
    // Jam paket: hanya dikirim kalau dipakai (atau sebelumnya dipakai), supaya database lama tanpa kolom itu tetap jalan.
    const tf = p.time_from ? String(p.time_from) : null
    const tt = p.time_to ? String(p.time_to) : null
    if ((tf && !HHMM.test(tf)) || (tt && !HHMM.test(tt))) throw new UserError('Format jam tidak valid.')
    if (tf && tt && hhmmToMin(tt) <= hhmmToMin(tf)) throw new UserError('Jam akhir harus setelah jam mulai.')
    const beforeWin = p.id ? (await store.listPackages()).find((x) => x.id === p.id) : undefined
    if (tf || tt || beforeWin?.time_from || beforeWin?.time_to) { next.time_from = tf; next.time_to = tt }
    // room_id hanya dikirim kalau dipakai (atau sebelumnya dipakai), supaya database lama tanpa kolom itu tetap jalan.
    const roomId = p.room_id ? String(p.room_id) : null
    const before = p.id ? (await store.listPackages()).find((x) => x.id === p.id) : undefined
    if (roomId) {
      if (!(await store.listRooms()).some((r) => r.id === roomId)) throw new UserError('Ruangan tidak ditemukan.')
      next.room_id = roomId
    } else if (before?.room_id) next.room_id = null
    return store.savePackage(next)
  })
}

export async function deletePackageAction(id: string): Promise<Res> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    await (await getStore()).deletePackage(id)
    return undefined
  })
}

export type AdminRoom = Room & { photos: string[] }

export async function listRoomsAdminAction(): Promise<Res<AdminRoom[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const store = await getStore()
    const [rooms, settings] = await Promise.all([store.listRooms(), store.getSettings()])
    return rooms.map((r) => ({ ...r, photos: storedPhotos(settings, r, rooms) }))
  })
}

export async function saveRoomAction(r: Partial<Room> & { name: string }): Promise<Res<Room>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const name = String(r.name ?? '').trim()
    if (!name || name.length > 40) throw new UserError('Nama ruangan 1–40 karakter.')
    const capacity = Math.floor(Number(r.capacity))
    if (!(capacity >= 1 && capacity <= 100)) throw new UserError('Kapasitas 1–100 orang.')
    const features = (r.features ?? []).map((f) => String(f).trim()).filter(Boolean).slice(0, 12)
    const store = await getStore()
    const sort = r.id ? Math.floor(Number(r.sort)) || 1 : (await store.listRooms()).length + 1
    return store.saveRoom({ id: r.id || undefined, name, description: String(r.description ?? '').slice(0, 300), features, capacity, is_active: r.is_active !== false, sort })
  })
}

export async function deleteRoomAction(id: string): Promise<Res> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const store = await getStore()
    const [rooms, settings] = await Promise.all([store.listRooms(), store.getSettings()])
    const room = rooms.find((r) => r.id === id)
    if (!room) throw new UserError('Ruangan tidak ditemukan.')
    if (rooms.length <= 1) throw new UserError('Minimal harus ada satu ruangan. Ubah saja ruangan ini kalau mau diganti.')
    const used = await store.countRoomBookings(id)
    if (used > 0) {
      throw new UserError(`Ruangan ini sudah punya ${used} booking, jadi tidak bisa dihapus supaya riwayat dan laporannya tetap utuh. Matikan centang "Aktif" supaya tidak tampil ke pelanggan.`)
    }
    const photos = storedPhotos(settings, room, rooms)
    await store.deleteRoom(id)
    // Bersihkan foto: daftar di pengaturan dulu, file belakangan (file yatim tidak masalah)
    const { [id]: _gone, ...rest } = settings.room_photos ?? {}
    await store.saveSettings({ room_photos: rest, ...(isFirst(room, rooms) ? { photos: [] } : {}) })
    await Promise.all(photos.map((u) => store.removePhoto(u).catch(() => {})))
    return undefined
  })
}

/* ───────────── Pengaturan ───────────── */

export async function getSettingsAdminAction(): Promise<Res<Settings>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return (await getStore()).getSettings()
  })
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/
export async function saveSettingsAction(s: Settings): Promise<Res<Settings>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const brand = String(s.brand_name ?? '').trim()
    if (!brand || brand.length > 40) throw new UserError('Nama tempat 1–40 karakter.')
    const hours: Record<string, DayHours> = {}
    for (let d = 0; d < 7; d++) {
      const h = s.hours?.[String(d)]
      if (!h || !HHMM.test(h.from) || !HHMM.test(h.to)) throw new UserError('Format jam buka/tutup salah.')
      if (h.open && hhmmToMin(h.to) <= hhmmToMin(h.from)) throw new UserError('Jam tutup harus setelah jam buka.')
      hours[String(d)] = { open: !!h.open, from: h.from, to: h.to }
    }
    const int = (v: unknown, lo: number, hi: number, label: string) => {
      const n = Math.floor(Number(v))
      if (!(n >= lo && n <= hi)) throw new UserError(`${label} harus ${lo}–${hi}.`)
      return n
    }
    const tz = String(s.timezone ?? '')
    try { new Intl.DateTimeFormat('en', { timeZone: tz }) } catch { throw new UserError('Zona waktu tidak dikenal (contoh: Asia/Jakarta).') }
    const closed = (s.closed_dates ?? []).filter(isDateString).sort().slice(0, 200)
    return (await getStore()).saveSettings({
      brand_name: brand,
      headline: String(s.headline ?? '').replace(/\r/g, '').split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3).join('\n').slice(0, 60) || DEFAULT_SETTINGS.headline,
      tagline: String(s.tagline ?? '').trim().slice(0, 140),
      address: String(s.address ?? '').trim().slice(0, 200),
      phone: String(s.phone ?? '').trim().slice(0, 30),
      whatsapp: String(s.whatsapp ?? '').trim().slice(0, 30),
      timezone: tz,
      hours,
      slot_interval_mins: [15, 30, 60].includes(Number(s.slot_interval_mins)) ? Number(s.slot_interval_mins) : 60,
      buffer_mins: int(s.buffer_mins, 0, 120, 'Jeda bersih-bersih'),
      min_notice_mins: int(s.min_notice_mins, 0, 1440, 'Minimal pesan sebelum mulai'),
      max_advance_days: int(s.max_advance_days, 0, 90, 'Batas booking ke depan'),
      cancel_before_mins: int(s.cancel_before_mins, 0, 2880, 'Batas pembatalan'),
      max_pax: int(s.max_pax, 1, 100, 'Maksimal orang'),
      closed_dates: closed,
    })
  })
}

/* ───────────── Foto ruangan ───────────── */

const MAX_PHOTOS = 8
const MAX_PHOTO_BYTES = 4 * 1024 * 1024
const looksLikeImage = (b: Uint8Array, type: string) =>
  (type === 'image/jpeg' && b[0] === 0xff && b[1] === 0xd8) ||
  (type === 'image/png' && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) ||
  (type === 'image/webp' && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46)

/** Foto tersimpan satu ruangan beserta cara menyimpan daftar barunya. */
async function photoBox(store: Store, roomId: string) {
  const [rooms, settings] = await Promise.all([store.listRooms(), store.getSettings()])
  const room = rooms.find((r) => r.id === roomId)
  if (!room) throw new UserError('Ruangan tidak ditemukan.')
  return {
    current: storedPhotos(settings, room, rooms),
    save: async (list: string[]) => (await store.saveSettings({ room_photos: { ...settings.room_photos, [roomId]: list } })).room_photos[roomId] ?? [],
  }
}

export async function addPhotoAction(form: FormData): Promise<Res<string[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const file = form.get('photo')
    if (!(file instanceof File)) throw new UserError('Pilih file foto dulu.')
    if (file.size > MAX_PHOTO_BYTES) throw new UserError('Foto terlalu besar (maksimal 4 MB).')
    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!looksLikeImage(bytes, file.type)) throw new UserError('Format foto harus JPG, PNG, atau WebP.')
    const store = await getStore()
    const box = await photoBox(store, String(form.get('roomId') ?? ''))
    if (box.current.length >= MAX_PHOTOS) throw new UserError(`Maksimal ${MAX_PHOTOS} foto per ruangan. Hapus salah satu dulu.`)
    let url: string
    try {
      url = await store.uploadPhoto(bytes, file.type)
    } catch (e) {
      throw new UserError(e instanceof Error ? e.message : 'Upload foto gagal.')
    }
    return box.save([...box.current, url])
  })
}

export async function removePhotoAction(roomId: string, url: string): Promise<Res<string[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const store = await getStore()
    const box = await photoBox(store, roomId)
    if (!box.current.includes(url)) return box.current
    const saved = await box.save(box.current.filter((p) => p !== url))
    await store.removePhoto(url).catch(() => {}) // file yatim tidak masalah, yang penting daftarnya sudah bersih
    return saved
  })
}

/** Pindahkan foto ke urutan pertama = jadi foto utama ruangan itu. */
export async function makeMainPhotoAction(roomId: string, url: string): Promise<Res<string[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    const box = await photoBox(await getStore(), roomId)
    if (!box.current.includes(url)) throw new UserError('Foto tidak ditemukan.')
    return box.save([url, ...box.current.filter((p) => p !== url)])
  })
}

/* ───────────── Staf ───────────── */

export async function listStaffAction(): Promise<Res<PublicStaff[]>> {
  return guard(async () => {
    await requireStaffAction(['admin'])
    return (await getStore()).listStaff()
  })
}

export async function saveStaffAction(input: { id?: string; username: string; name: string; role: Role; password?: string; is_active: boolean }): Promise<Res> {
  return guard(async () => {
    const me = await requireStaffAction(['admin'])
    const store = await getStore()
    const name = String(input.name ?? '').trim()
    if (!name || name.length > 40) throw new UserError('Nama 1–40 karakter.')
    if (!['admin', 'cashier'].includes(input.role)) throw new UserError('Peran tidak valid.')
    const pw = String(input.password ?? '')
    if (input.id) {
      if (input.id === me.sid && (!input.is_active || input.role !== 'admin')) throw new UserError('Kamu tidak bisa menonaktifkan atau menurunkan akunmu sendiri.')
      if (pw && pw.length < 6) throw new UserError('Password minimal 6 karakter.')
      await store.updateStaff(input.id, { name, role: input.role, is_active: input.is_active, ...(pw ? { password_hash: hashPasswordSync(pw) } : {}) })
    } else {
      const username = String(input.username ?? '').trim().toLowerCase()
      if (!/^[a-z0-9._@-]{3,40}$/.test(username)) throw new UserError('Username 3–40 karakter, boleh huruf, angka, titik, strip, atau @.')
      if (pw.length < 6) throw new UserError('Password minimal 6 karakter.')
      await store.insertStaff({ username, name, role: input.role, password_hash: hashPasswordSync(pw), is_active: true })
    }
    return undefined
  })
}
