import { AuthError } from '@/lib/server/auth'
import { SlotTakenError } from '@/lib/server/store'

export type Res<T = undefined> = { ok: true; data: T } | { ok: false; error: string }

export const ok = <T,>(data: T): Res<T> => ({ ok: true, data })
export const err = (error: string): Res<never> => ({ ok: false, error })

/** Bungkus server action: error yang dikenal jadi pesan ramah, sisanya dicatat & disamarkan. */
export async function guard<T>(fn: () => Promise<T>): Promise<Res<T>> {
  try {
    return ok(await fn())
  } catch (e) {
    if (e instanceof UserError || e instanceof AuthError || e instanceof SlotTakenError) return err(e.message)
    console.error('[action]', e)
    return err('Terjadi kesalahan di server. Coba lagi sebentar.')
  }
}

export class UserError extends Error {}
