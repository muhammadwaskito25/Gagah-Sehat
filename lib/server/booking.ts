import { computeSlots, nowIn, type Occupied, type Slot } from '../slots'
import { ACTIVE_STATUSES, type Booking, type Pkg, type Promo, type Room, type Settings } from '../types'
import { priceWithPromo, priceWithPromoParts, type PromoContext } from '../promo'
import { quoteDuration } from '../duration'
import { durationLabel } from '../format'
import { cheapestOf, displayPhotos, packagesForRoom } from '../rooms'
import { getStore, type Store } from './store'

export interface PublicRoom extends Room {
  photos: string[]
  /** Paket termurah yang berlaku di ruangan ini (untuk label harga di foto). */
  from_price: number
  from_mins: number
}

export interface PublicInfo {
  settings: Settings
  /** Ruangan aktif yang punya minimal satu paket online. */
  rooms: PublicRoom[]
  /** Semua paket yang bisa dipesan online (sebagian bisa khusus satu ruangan). */
  packages: Pkg[]
  /** Promo yang masih aktif dan belum berakhir. Harga akhir dihitung per jam main dengan priceWithPromo. */
  promos: Promo[]
  today: string
}

/** Ruangan yang dipilih: sesuai id kalau ada, kalau tidak ruangan aktif pertama. */
export const pickRoom = <T extends Room>(rooms: T[], roomId?: string | null): T | undefined => (roomId ? rooms.find((r) => r.id === roomId) : rooms[0])

export async function activeRooms(store: Store): Promise<Room[]> {
  return (await store.listRooms()).filter((r) => r.is_active)
}

export async function getPublicInfo(): Promise<PublicInfo> {
  const store = await getStore()
  const [settings, all, allPackages, allPromos] = await Promise.all([store.getSettings(), store.listRooms(), store.listPackages(), store.listPromos()])
  const packages = allPackages.filter((p) => p.is_active && p.online_bookable)
  const rooms: PublicRoom[] = []
  for (const r of all) {
    if (!r.is_active) continue
    const cheapest = cheapestOf(packagesForRoom(packages, r.id))
    if (!cheapest) continue
    rooms.push({ ...r, photos: displayPhotos(settings, r, all), from_price: cheapest.price, from_mins: cheapest.duration_mins })
  }
  const today = nowIn(settings.timezone).date
  const promos = allPromos.filter((p) => p.is_active && (!p.end_date || p.end_date >= today))
  return { settings, rooms, packages, promos, today }
}

/** Harga untuk satu sesi setelah promo, plus kolom catatan promo untuk disimpan di booking (kosong kalau tidak ada promo). */
export function promoPricing(promos: Promo[], ctx: PromoContext, original: number) {
  const r = priceWithPromo(promos, ctx, original)
  return { price: r.price, fields: r.promo ? { promo_name: r.promo.name, promo_discount: r.discount } : {} }
}

export const occupiedOf = (bookings: Booking[], roomId: string): Occupied[] =>
  bookings.filter((b) => b.room_id === roomId && ACTIVE_STATUSES.includes(b.status)).map((b) => ({ start_min: b.start_min, end_min: b.end_min }))

export async function slotsFor(store: Store, settings: Settings, room: Room, pkg: Pkg, date: string): Promise<Slot[]> {
  const day = await store.bookingsOnDate(date)
  return computeSlots({
    date,
    now: nowIn(settings.timezone),
    settings,
    durationMins: pkg.duration_mins,
    occupied: occupiedOf(day, room.id),
  })
}

export const isDateString = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s))

/**
 * Sesi dengan durasi bebas: kombinasi paket termurah untuk `mins`, dibungkus jadi satu "paket" virtual
 * (durasi dan harga sesuai pilihan) supaya perhitungan jam kosong tetap memakai satu jalur.
 */
export function virtualPackage(pkgs: Pkg[], mins: number, startMin?: number | null): { pkg: Pkg; parts: Pkg[]; name: string } | null {
  const q = quoteDuration(pkgs, mins, startMin)
  if (!q) return null
  const single = q.parts.length === 1 && q.parts[0].duration_mins === mins
  const name = single ? q.parts[0].name : durationLabel(mins)
  return { pkg: { ...q.anchor, duration_mins: mins, price: q.price, name }, parts: q.parts, name }
}

/** Harga dengan promo untuk paket virtual hasil virtualPackage. */
export function promoPricingParts(promos: Promo[], ctx: Omit<PromoContext, 'packageId'>, parts: Pkg[], original: number) {
  const r = priceWithPromoParts(promos, ctx, parts, original)
  return { price: r.price, fields: r.promo ? { promo_name: r.promo.name, promo_discount: r.discount } : {} }
}
