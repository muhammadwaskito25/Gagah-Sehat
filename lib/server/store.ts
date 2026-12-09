/**
 * Lapisan data. Semua akses database lewat interface Store, jadi ada dua implementasi:
 *  - supabaseStore : dipakai kalau SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY ada (produksi)
 *  - memoryStore   : mode demo tanpa database (data hilang saat server restart)
 */
import type { Booking, Pkg, Promo, PublicStaff, Room, Settings, Staff } from '../types'

export class SlotTakenError extends Error {
  constructor() {
    super('Jam itu baru saja diambil orang lain. Pilih jam lain ya.')
    this.name = 'SlotTakenError'
  }
}

export type NewBooking = Omit<Booking, 'id' | 'created_at'>

export interface Store {
  readonly kind: 'supabase' | 'memory'
  getSettings(): Promise<Settings>
  saveSettings(patch: Partial<Settings>): Promise<Settings>
  /** Simpan satu foto ruangan dan kembalikan URL publiknya. */
  uploadPhoto(bytes: Uint8Array, contentType: string): Promise<string>
  /** Hapus file foto (diabaikan kalau URL-nya bukan file buatan kita). */
  removePhoto(url: string): Promise<void>

  listRooms(): Promise<Room[]>
  saveRoom(room: Partial<Room> & { name: string }): Promise<Room>
  /** Jumlah booking (semua status) yang pernah memakai ruangan ini. */
  countRoomBookings(id: string): Promise<number>
  /** Hapus ruangan beserta paket khusus ruangan itu. Booking tidak ikut dihapus, jadi cek countRoomBookings dulu. */
  deleteRoom(id: string): Promise<void>

  listPromos(): Promise<Promo[]>
  savePromo(promo: Partial<Promo> & { name: string }): Promise<Promo>
  deletePromo(id: string): Promise<void>

  listPackages(): Promise<Pkg[]>
  savePackage(pkg: Partial<Pkg> & { name: string }): Promise<Pkg>
  deletePackage(id: string): Promise<void>

  bookingsOnDate(date: string): Promise<Booking[]>
  bookingsBetween(from: string, to: string): Promise<Booking[]>
  bookingsByPhone(phone: string, fromDate: string): Promise<Booking[]>
  getBooking(id: string): Promise<Booking | null>
  getBookingByCode(code: string): Promise<Booking | null>
  insertBooking(b: NewBooking): Promise<Booking>
  updateBooking(id: string, patch: Partial<Booking>): Promise<Booking>

  listStaff(): Promise<PublicStaff[]>
  countStaff(): Promise<number>
  getStaffById(id: string): Promise<Staff | null>
  getStaffByUsername(username: string): Promise<Staff | null>
  insertStaff(s: Omit<Staff, 'id' | 'created_at'>): Promise<Staff>
  updateStaff(id: string, patch: Partial<Staff>): Promise<Staff>
}

let cached: Store | null = null
export async function getStore(): Promise<Store> {
  if (cached) return cached
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (url && key) {
    const { createSupabaseStore } = await import('./supabaseStore')
    cached = createSupabaseStore(url, key)
  } else {
    if (process.env.NODE_ENV === 'production' && process.env.ALLOW_DEMO_STORE !== '1') {
      throw new Error('Database belum dikonfigurasi: isi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di environment.')
    }
    const { createMemoryStore } = await import('./memoryStore')
    cached = createMemoryStore()
  }
  return cached
}

export const stripStaff = ({ password_hash: _ph, ...rest }: Staff): PublicStaff => rest
