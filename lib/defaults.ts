import type { DayHours, Settings, Room, Pkg } from './types'

const day = (open = true, from = '10:00', to = '22:00'): DayHours => ({ open, from, to })

/** Pengaturan awal. Semua bisa diubah owner di Admin > Pengaturan. */
export const DEFAULT_SETTINGS: Settings = {
  brand_name: 'Playroom',
  headline: 'Pilih jam, langsung main.',
  tagline: 'Private room buat main bareng',
  address: 'Alamat belum diisi',
  phone: '',
  whatsapp: '',
  timezone: 'Asia/Jakarta',
  hours: { '0': day(), '1': day(), '2': day(), '3': day(), '4': day(), '5': day(true, '10:00', '23:00'), '6': day(true, '10:00', '23:00') },
  slot_interval_mins: 60,
  buffer_mins: 0,
  min_notice_mins: 30,
  max_advance_days: 14,
  cancel_before_mins: 60,
  max_pax: 10,
  closed_dates: [],
  photos: [],
  room_photos: {},
}

export const DEFAULT_ROOM: Omit<Room, 'id'> = {
  name: 'Private Space',
  description: 'Satu ruangan tertutup buat kamu dan gengmu, lengkap dengan semua perangkat hiburan.',
  features: ['TV 55 inch', 'PS5', 'Karaoke', 'Board games'],
  capacity: 10,
  is_active: true,
  sort: 1,
}

export const DEFAULT_PACKAGES: Omit<Pkg, 'id'>[] = [
  { name: '1 Jam', description: 'Cukup buat satu-dua ronde.', duration_mins: 60, price: 50000, is_active: true, online_bookable: true, sort: 1 },
  { name: '2 Jam', description: 'Pas buat main santai bareng teman.', duration_mins: 120, price: 90000, is_active: true, online_bookable: true, sort: 2 },
  { name: '3 Jam', description: 'Maraton game, karaoke, dan board game.', duration_mins: 180, price: 125000, is_active: true, online_bookable: true, sort: 3 },
]
