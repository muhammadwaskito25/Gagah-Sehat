export type Role = 'admin' | 'cashier'

export interface Room {
  id: string
  name: string
  description: string
  features: string[]
  capacity: number
  is_active: boolean
  sort: number
}

export interface Pkg {
  id: string
  name: string
  description: string
  duration_mins: number
  price: number
  is_active: boolean
  online_bookable: boolean
  sort: number
  /** Kosong/null = berlaku di semua ruangan. Isi = hanya untuk ruangan itu. */
  room_id?: string | null
  /** Jam mulai sesi yang boleh memakai paket ini, "HH:MM". Kosong = sepanjang hari. time_to tidak termasuk. */
  time_from?: string | null
  time_to?: string | null
}

export type BookingStatus = 'booked' | 'playing' | 'done' | 'cancelled' | 'no_show'
export type PayMethod = 'cash' | 'qris' | 'debit' | 'transfer'
export type BookingSource = 'online' | 'walkin'

export interface Booking {
  id: string
  code: string
  room_id: string
  package_id: string | null
  package_name: string
  customer_name: string
  phone: string
  pax: number
  date: string // YYYY-MM-DD (zona waktu tempat)
  start_min: number // menit sejak 00:00
  end_min: number
  status: BookingStatus
  source: BookingSource
  price: number
  extra_mins: number
  extra_price: number
  discount: number
  /** Nama promo yang berlaku saat booking dibuat dan nilai potongannya. `price` sudah setelah promo. */
  promo_name?: string
  promo_discount?: number
  paid: boolean
  pay_method: PayMethod | null
  paid_amount: number
  paid_at: string | null
  notes: string
  cancel_reason: string
  created_at: string
}

export interface DayHours {
  open: boolean
  from: string // "HH:MM"
  to: string // "HH:MM" (boleh "24:00")
}

export interface Settings {
  brand_name: string
  /** Judul besar di beranda. */
  headline: string
  tagline: string
  address: string
  phone: string
  whatsapp: string
  timezone: string
  hours: Record<string, DayHours> // kunci "0".."6" (0 = Minggu)
  slot_interval_mins: number
  buffer_mins: number
  min_notice_mins: number
  max_advance_days: number
  cancel_before_mins: number
  max_pax: number
  closed_dates: string[]
  /** Foto lama dari saat ruangan masih satu. Dipakai untuk ruangan pertama selama belum ada foto per ruangan. */
  photos: string[]
  /** Foto per ruangan: id ruangan -> daftar URL. Foto pertama = foto utama. */
  room_photos: Record<string, string[]>
}

export interface Staff {
  id: string
  username: string
  name: string
  role: Role
  password_hash: string
  is_active: boolean
  created_at: string
}

export type PublicStaff = Omit<Staff, 'password_hash'>

export const ACTIVE_STATUSES: BookingStatus[] = ['booked', 'playing']
export const bookingTotal = (b: Pick<Booking, 'price' | 'extra_price' | 'discount'>) =>
  Math.max(0, b.price + b.extra_price - b.discount)

/** Promo berjadwal. Daftar kosong (days, room_ids, package_ids) = berlaku untuk semua. */
export interface Promo {
  id: string
  name: string
  description: string
  discount_type: 'percent' | 'fixed'
  discount_value: number
  /** Batas potongan untuk promo persen (rupiah). null = tanpa batas. */
  max_discount: number | null
  /** Hanya untuk potongan rupiah: true = dipotong setiap jam main, false/kosong = sekali per booking. */
  per_hour?: boolean
  /** Hari berlaku, 0 = Minggu. */
  days: number[]
  /** Jam mulai main yang dapat promo, "HH:MM". Mulai dari time_from sampai sebelum time_to. */
  time_from: string | null
  time_to: string | null
  start_date: string | null
  end_date: string | null
  room_ids: string[]
  package_ids: string[]
  is_active: boolean
}
