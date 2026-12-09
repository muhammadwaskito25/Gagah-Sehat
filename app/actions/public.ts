'use server'

import { activeRooms, getPublicInfo, isDateString, pickRoom, promoPricing, slotsFor } from '@/lib/server/booking'
import { packagesForRoom } from '@/lib/rooms'
import { getStore } from '@/lib/server/store'
import { canCancel, makeCode, nowIn, normalizePhone, type Slot } from '@/lib/slots'
import type { Booking } from '@/lib/types'
import { guard, UserError, type Res } from './common'

export interface SlotsResult {
  slots: Slot[]
  closed: boolean
}

/** Jam yang bisa dipilih untuk satu paket pada satu tanggal. */
export async function getSlotsAction(date: string, packageId: string, roomId?: string): Promise<Res<SlotsResult>> {
  return guard(async () => {
    if (!isDateString(date)) throw new UserError('Tanggal tidak valid.')
    const store = await getStore()
    const [settings, rooms, packages] = await Promise.all([store.getSettings(), activeRooms(store), store.listPackages()])
    const room = pickRoom(rooms, roomId)
    const pkg = room && packagesForRoom(packages, room.id).find((p) => p.id === packageId && p.is_active && p.online_bookable)
    if (!room || !pkg) throw new UserError('Paket belum tersedia.')
    const slots = await slotsFor(store, settings, room, pkg, date)
    return { slots, closed: slots.length === 0 }
  })
}

export interface CreateBookingInput {
  roomId?: string
  packageId: string
  date: string
  startMin: number
  name: string
  phone: string
  pax: number
  notes: string
  website?: string // honeypot: harus kosong
}

export interface BookingSummary {
  code: string
  room_name: string
  date: string
  start_min: number
  end_min: number
  package_name: string
  price: number
  /** Promo yang dipakai dan potongannya (kosong kalau tidak ada promo). */
  promo_name?: string
  promo_discount?: number
  customer_name: string
  pax: number
}

export async function createBookingAction(input: CreateBookingInput): Promise<Res<BookingSummary>> {
  return guard(async () => {
    if (input.website) throw new UserError('Permintaan ditolak.')
    const store = await getStore()
    const { settings, rooms, packages, promos, today } = await getPublicInfo()
    const room = pickRoom(rooms, input.roomId)
    if (!room) throw new UserError('Ruangan belum tersedia untuk dibooking.')
    const pkg = packagesForRoom(packages, room.id).find((p) => p.id === input.packageId)
    if (!pkg) throw new UserError('Paket tidak ditemukan.')
    if (!isDateString(input.date)) throw new UserError('Tanggal tidak valid.')

    const name = String(input.name ?? '').trim().replace(/\s+/g, ' ')
    if (name.length < 2 || name.length > 60) throw new UserError('Nama diisi 2–60 huruf ya.')
    const phone = normalizePhone(String(input.phone ?? ''))
    if (!phone) throw new UserError('Nomor WhatsApp belum benar. Contoh: 081234567890')
    const maxPax = Math.min(settings.max_pax, room.capacity)
    const pax = Math.floor(Number(input.pax))
    if (!(pax >= 1 && pax <= maxPax)) throw new UserError(`Jumlah orang 1–${maxPax}.`)
    const notes = String(input.notes ?? '').trim().slice(0, 200)

    // Jam harus benar-benar tersedia menurut aturan server (bukan percaya kiriman browser)
    const slots = await slotsFor(store, settings, room, pkg, input.date)
    const slot = slots.find((s) => s.start_min === input.startMin)
    if (!slot) throw new UserError('Jam itu tidak tersedia.')
    if (!slot.available) throw new UserError('Jam itu sudah tidak tersedia. Pilih jam lain ya.')

    // Harga dihitung server dari promo yang berlaku untuk jam mulai ini, bukan dari kiriman browser
    const pricing = promoPricing(promos, { roomId: room.id, packageId: pkg.id, date: input.date, startMin: slot.start_min }, pkg.price)

    // Batasi booking aktif per nomor supaya slot tidak diborong
    const mine = (await store.bookingsByPhone(phone, today)).filter((b) => b.status === 'booked' && b.source === 'online')
    if (mine.length >= 3) throw new UserError('Kamu sudah punya 3 booking aktif. Batalkan atau tunggu salah satunya selesai dulu.')

    const b = await store.insertBooking({
      code: makeCode(),
      room_id: room.id,
      package_id: pkg.id,
      package_name: pkg.name,
      customer_name: name,
      phone,
      pax,
      date: input.date,
      start_min: slot.start_min,
      end_min: slot.end_min,
      status: 'booked',
      source: 'online',
      price: pricing.price,
      ...pricing.fields,
      extra_mins: 0,
      extra_price: 0,
      discount: 0,
      paid: false,
      pay_method: null,
      paid_amount: 0,
      paid_at: null,
      notes,
      cancel_reason: '',
    })
    return { code: b.code, room_name: room.name, date: b.date, start_min: b.start_min, end_min: b.end_min, package_name: b.package_name, price: b.price, promo_name: b.promo_name || undefined, promo_discount: b.promo_discount || undefined, customer_name: b.customer_name, pax: b.pax }
  })
}

export interface MyBooking {
  code: string
  room_name: string
  date: string
  start_min: number
  end_min: number
  package_name: string
  price: number
  promo_name?: string
  promo_discount?: number
  status: Booking['status']
  can_cancel: boolean
}

/** Booking mendatang milik satu nomor HP (tanpa nama/nomor orang lain). */
export async function lookupBookingsAction(phoneRaw: string): Promise<Res<{ bookings: MyBooking[]; cancel_before_mins: number }>> {
  return guard(async () => {
    const phone = normalizePhone(String(phoneRaw ?? ''))
    if (!phone) throw new UserError('Nomor WhatsApp belum benar. Contoh: 081234567890')
    const store = await getStore()
    const settings = await store.getSettings()
    const now = nowIn(settings.timezone)
    const list = (await store.bookingsByPhone(phone, now.date)).filter((b) => b.status !== 'cancelled' || b.date >= now.date)
    const roomNames = new Map((await store.listRooms()).map((r) => [r.id, r.name]))
    return {
      cancel_before_mins: settings.cancel_before_mins,
      bookings: list.map((b) => ({
        code: b.code, room_name: roomNames.get(b.room_id) ?? '', date: b.date, start_min: b.start_min, end_min: b.end_min, package_name: b.package_name, price: b.price, promo_name: b.promo_name || undefined, promo_discount: b.promo_discount || undefined, status: b.status,
        can_cancel: canCancel(b, now, settings.cancel_before_mins),
      })),
    }
  })
}

export async function cancelBookingAction(code: string, phoneRaw: string): Promise<Res> {
  return guard(async () => {
    const phone = normalizePhone(String(phoneRaw ?? ''))
    const store = await getStore()
    const b = await store.getBookingByCode(String(code ?? '').trim())
    if (!phone || !b || b.phone !== phone) throw new UserError('Booking tidak ditemukan.')
    const settings = await store.getSettings()
    if (!canCancel(b, nowIn(settings.timezone), settings.cancel_before_mins)) {
      const h = settings.cancel_before_mins / 60
      throw new UserError(`Booking hanya bisa dibatalkan sampai ${h >= 1 ? `${h} jam` : `${settings.cancel_before_mins} menit`} sebelum mulai. Hubungi kami lewat WhatsApp.`)
    }
    await store.updateBooking(b.id, { status: 'cancelled', cancel_reason: 'Dibatalkan pelanggan' })
    return undefined
  })
}
