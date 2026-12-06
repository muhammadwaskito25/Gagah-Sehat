import { NextResponse } from 'next/server'
import { getStore } from '@/lib/server/store'

export const dynamic = 'force-dynamic'

/** Cek cepat konfigurasi: variabel apa yang terbaca dan apakah tabel bisa dibuka. Tidak menampilkan nilai rahasia. */
export async function GET() {
  const env = {
    SUPABASE_URL: !!(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL),
    SUPABASE_SERVICE_ROLE_KEY: !!process.env.SUPABASE_SERVICE_ROLE_KEY,
    SESSION_SECRET: (process.env.SESSION_SECRET ?? '').length >= 16,
    ADMIN_USERNAME: !!process.env.ADMIN_USERNAME,
    ADMIN_PASSWORD: !!process.env.ADMIN_PASSWORD,
  }
  let db: { ok: boolean; error?: string; rooms?: number; packages?: number } = { ok: false }
  try {
    const store = await getStore()
    const [settings, rooms, packages] = await Promise.all([store.getSettings(), store.listRooms(), store.listPackages()])
    db = { ok: !!settings, rooms: rooms.length, packages: packages.length }
  } catch (e) {
    db = { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
  return NextResponse.json({ env, db })
}
