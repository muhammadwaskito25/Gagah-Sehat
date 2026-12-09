import type { Pkg, Room, Settings } from './types'

/** Foto contoh untuk ruangan pertama selama belum ada foto yang diunggah. */
export const SAMPLE_PHOTO = '/images/room-1.jpg'

/** Paket yang berlaku di satu ruangan: paket umum (tanpa ruangan) + paket khusus ruangan itu. */
export const packagesForRoom = (packages: Pkg[], roomId: string): Pkg[] => packages.filter((p) => !p.room_id || p.room_id === roomId)

export const cheapestOf = (packages: Pkg[]): Pkg | null => (packages.length ? [...packages].sort((a, b) => a.price - b.price || a.duration_mins - b.duration_mins)[0] : null)
export const shortestOf = (packages: Pkg[]): Pkg | null => (packages.length ? [...packages].sort((a, b) => a.duration_mins - b.duration_mins || a.price - b.price)[0] : null)

export const isFirst = (room: Room, all: Room[]) => [...all].sort((a, b) => a.sort - b.sort)[0]?.id === room.id

/** Foto yang tersimpan untuk ruangan ini (tanpa foto contoh). `all` = semua ruangan, termasuk yang nonaktif. */
export function storedPhotos(settings: Settings, room: Room, all: Room[]): string[] {
  const own = settings.room_photos?.[room.id]
  if (own) return own
  return isFirst(room, all) ? settings.photos ?? [] : []
}

/** Foto yang ditampilkan ke pelanggan. Ruangan pertama tanpa foto memakai foto contoh; ruangan lain dibiarkan kosong. */
export function displayPhotos(settings: Settings, room: Room, all: Room[]): string[] {
  const p = storedPhotos(settings, room, all)
  return p.length ? p : isFirst(room, all) ? [SAMPLE_PHOTO] : []
}
