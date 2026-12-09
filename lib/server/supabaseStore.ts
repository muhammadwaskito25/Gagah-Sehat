import { createClient, type PostgrestError } from '@supabase/supabase-js'
import { DEFAULT_PACKAGES, DEFAULT_ROOM, DEFAULT_SETTINGS } from '../defaults'
import { makeCode } from '../slots'
import type { Booking, Pkg, Promo, Room, Settings, Staff } from '../types'
import { SlotTakenError, stripStaff, type NewBooking, type Store } from './store'

function fail(error: PostgrestError | null, fallback = 'Database error'): never {
  if (error?.code === '23P01') throw new SlotTakenError()
  throw new Error(error?.message || fallback)
}

const MISSING = /pr_promos|promo_name|promo_discount|schema cache/i

export function createSupabaseStore(url: string, serviceKey: string): Store {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })

  async function ensureSeed() {
    const { count: rc } = await db.from('pr_rooms').select('id', { count: 'exact', head: true })
    if (!rc) await db.from('pr_rooms').insert(DEFAULT_ROOM)
    const { count: pc } = await db.from('pr_packages').select('id', { count: 'exact', head: true })
    if (!pc) await db.from('pr_packages').insert(DEFAULT_PACKAGES)
  }
  // Foto ruangan disimpan di Supabase Storage (bucket publik). Bucket dibuat otomatis kalau belum ada.
  const BUCKET = 'playroom'
  async function ensureBucket() {
    const { data } = await db.storage.getBucket(BUCKET)
    if (data) return
    const { error } = await db.storage.createBucket(BUCKET, { public: true, fileSizeLimit: 5 * 1024 * 1024, allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'] })
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Tempat simpan foto belum ada dan gagal dibuat otomatis (${error.message}). Buat bucket publik bernama "${BUCKET}" di Supabase, menu Storage.`)
    }
  }
  let bucketReady: Promise<void> | null = null
  const bucketOnce = () => (bucketReady ??= ensureBucket().catch((e) => { bucketReady = null; throw e }))

  let seeded: Promise<void> | null = null
  const seedOnce = () => (seeded ??= ensureSeed().catch(() => { seeded = null }))

  const store: Store = {
    kind: 'supabase',

    async getSettings() {
      const { data, error } = await db.from('pr_settings').select('data').eq('id', 1).maybeSingle()
      if (error) fail(error)
      return { ...DEFAULT_SETTINGS, ...(data?.data as Partial<Settings> | undefined) }
    },
    async saveSettings(patch) {
      const next = { ...(await store.getSettings()), ...patch }
      const { error } = await db.from('pr_settings').upsert({ id: 1, data: next })
      if (error) fail(error)
      return next
    },

    async uploadPhoto(bytes, contentType) {
      await bucketOnce()
      const ext = contentType === 'image/png' ? 'png' : contentType === 'image/webp' ? 'webp' : 'jpg'
      const path = `rooms/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const { error } = await db.storage.from(BUCKET).upload(path, bytes, { contentType, cacheControl: '31536000', upsert: false })
      if (error) throw new Error(`Upload foto gagal: ${error.message}`)
      return db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
    },
    async removePhoto(url) {
      const marker = `/storage/v1/object/public/${BUCKET}/`
      const i = url.indexOf(marker)
      if (i < 0) return
      await db.storage.from(BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))])
    },

    async listRooms() {
      await seedOnce()
      const { data, error } = await db.from('pr_rooms').select('*').order('sort')
      if (error) fail(error)
      return (data ?? []) as Room[]
    },
    async saveRoom(r) {
      const q = r.id ? db.from('pr_rooms').update(r).eq('id', r.id) : db.from('pr_rooms').insert(r)
      const { data, error } = await q.select().single()
      if (error) fail(error)
      return data as Room
    },

    async listPromos() {
      const { data, error } = await db.from('pr_promos').select('*').order('created_at')
      // Tabel belum dibuat (SQL promo belum dijalankan): anggap belum ada promo, jangan matikan booking.
      if (error) { if (MISSING.test(error.message) || error.code === '42P01') return []; fail(error) }
      return (data ?? []) as Promo[]
    },
    async savePromo(p) {
      const run = (row: typeof p) => (row.id ? db.from('pr_promos').update(row).eq('id', row.id) : db.from('pr_promos').insert(row)).select().single()
      let { data, error } = await run(p)
      // Kolom per_hour belum ada (SQL belum dijalankan): promo biasa tetap bisa disimpan, "per jam" tidak.
      if (error && /per_hour/i.test(error.message)) {
        if (p.per_hour) throw new Error('Database belum punya kolom "per jam" untuk promo. Jalankan baris `alter table pr_promos add column if not exists per_hour ...` di bawah supabase/playroom.sql lewat Supabase > SQL Editor.')
        const { per_hour: _omit, ...rest } = p
        ;({ data, error } = await run(rest))
      }
      if (error && (MISSING.test(error.message) || error.code === '42P01')) {
        throw new Error('Tabel promo belum ada di database. Jalankan bagian "promo" di bawah supabase/playroom.sql lewat Supabase > SQL Editor.')
      }
      if (error) fail(error)
      return data as Promo
    },
    async deletePromo(id) {
      const { error } = await db.from('pr_promos').delete().eq('id', id)
      if (error) fail(error)
    },

    async countRoomBookings(id) {
      const { count, error } = await db.from('pr_bookings').select('id', { count: 'exact', head: true }).eq('room_id', id)
      if (error) fail(error)
      return count ?? 0
    },
    async deleteRoom(id) {
      const { error } = await db.from('pr_rooms').delete().eq('id', id)
      if (error) fail(error)
    },

    async listPackages() {
      await seedOnce()
      const { data, error } = await db.from('pr_packages').select('*').order('sort')
      if (error) fail(error)
      return (data ?? []) as Pkg[]
    },
    async savePackage(p) {
      const q = p.id ? db.from('pr_packages').update(p).eq('id', p.id) : db.from('pr_packages').insert(p)
      const { data, error } = await q.select().single()
      if (error && /time_from|time_to/.test(error.message)) {
        throw new Error('Database belum punya kolom jam paket (time_from, time_to). Jalankan bagian "jam paket" di bawah supabase/playroom.sql lewat Supabase > SQL Editor.')
      }
      if (error && /room_id/.test(error.message)) {
        throw new Error('Database belum punya kolom room_id. Jalankan baris "alter table pr_packages ..." di bagian bawah supabase/playroom.sql lewat Supabase > SQL Editor.')
      }
      if (error) fail(error)
      return data as Pkg
    },
    async deletePackage(id) {
      const { error } = await db.from('pr_packages').delete().eq('id', id)
      if (error) fail(error)
    },

    async bookingsOnDate(date) {
      const { data, error } = await db.from('pr_bookings').select('*').eq('date', date).order('start_min')
      if (error) fail(error)
      return (data ?? []) as Booking[]
    },
    async bookingsBetween(from, to) {
      const { data, error } = await db.from('pr_bookings').select('*').gte('date', from).lte('date', to).order('date').order('start_min').limit(5000)
      if (error) fail(error)
      return (data ?? []) as Booking[]
    },
    async bookingsByPhone(phone, fromDate) {
      const { data, error } = await db.from('pr_bookings').select('*').eq('phone', phone).gte('date', fromDate).order('date').order('start_min')
      if (error) fail(error)
      return (data ?? []) as Booking[]
    },
    async getBooking(id) {
      const { data, error } = await db.from('pr_bookings').select('*').eq('id', id).maybeSingle()
      if (error) fail(error)
      return (data as Booking) ?? null
    },
    async getBookingByCode(code) {
      const { data, error } = await db.from('pr_bookings').select('*').eq('code', code.toUpperCase()).maybeSingle()
      if (error) fail(error)
      return (data as Booking) ?? null
    },
    async insertBooking(nb: NewBooking) {
      for (let attempt = 0; attempt < 4; attempt++) {
        const code = attempt === 0 ? nb.code : makeCode()
        const { data, error } = await db.from('pr_bookings').insert({ ...nb, code }).select().single()
        if (!error) return data as Booking
        if (error.code === '23505' && /code/.test(error.message)) continue // kode kembar: coba kode lain
        fail(error)
      }
      throw new Error('Gagal membuat kode booking, coba lagi')
    },
    async updateBooking(id, patch) {
      const { id: _id, created_at: _c, ...rest } = patch
      const { data, error } = await db.from('pr_bookings').update(rest).eq('id', id).select().single()
      if (error) fail(error)
      return data as Booking
    },

    async listStaff() {
      const { data, error } = await db.from('pr_staff').select('*').order('created_at')
      if (error) fail(error)
      return ((data ?? []) as Staff[]).map(stripStaff)
    },
    async countStaff() {
      const { count, error } = await db.from('pr_staff').select('id', { count: 'exact', head: true })
      if (error) fail(error)
      return count ?? 0
    },
    async getStaffById(id) {
      const { data, error } = await db.from('pr_staff').select('*').eq('id', id).maybeSingle()
      if (error) fail(error)
      return (data as Staff) ?? null
    },
    async getStaffByUsername(username) {
      const { data, error } = await db.from('pr_staff').select('*').eq('username', username.toLowerCase()).maybeSingle()
      if (error) fail(error)
      return (data as Staff) ?? null
    },
    async insertStaff(s) {
      const { data, error } = await db.from('pr_staff').insert(s).select().single()
      if (error?.code === '23505') throw new Error('Username sudah dipakai')
      if (error) fail(error)
      return data as Staff
    },
    async updateStaff(id, patch) {
      const { id: _id, created_at: _c, ...rest } = patch
      const { data, error } = await db.from('pr_staff').update(rest).eq('id', id).select().single()
      if (error) fail(error)
      return data as Staff
    },
  }
  return store
}
