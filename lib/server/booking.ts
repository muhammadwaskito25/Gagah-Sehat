import { computeSlots, nowIn, type Occupied, type Slot } from '../slots'
import { ACTIVE_STATUSES, type Booking, type Pkg, type Room, type Settings } from '../types'
import { getStore, type Store } from './store'

export interface PublicInfo {
  settings: Settings
  room: Room | null
  packages: Pkg[]
  today: string
}

/** Ruangan aktif pertama (saat ini hanya satu private space; struktur sudah siap multi-ruangan). */
export async function primaryRoom(store: Store): Promise<Room | null> {
  const rooms = await store.listRooms()
  return rooms.find((r) => r.is_active) ?? null
}

export async function getPublicInfo(): Promise<PublicInfo> {
  const store = await getStore()
  const [settings, room, packages] = await Promise.all([store.getSettings(), primaryRoom(store), store.listPackages()])
  return {
    settings,
    room,
    packages: packages.filter((p) => p.is_active && p.online_bookable),
    today: nowIn(settings.timezone).date,
  }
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
