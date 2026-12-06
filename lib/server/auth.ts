import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { SESSION_COOKIE, verifySession, type SessionPayload } from '../session'
import type { Role } from '../types'
import { getStore } from './store'

export async function getSession(): Promise<SessionPayload | null> {
  const jar = await cookies()
  return verifySession(jar.get(SESSION_COOKIE)?.value)
}

/** Untuk halaman (server component): arahkan ke login kalau belum masuk / tidak berhak. */
export async function requireStaff(roles: Role[] = ['admin', 'cashier']): Promise<SessionPayload> {
  const s = await getSession()
  if (!s) redirect('/login')
  if (!roles.includes(s.role)) redirect(s.role === 'admin' ? '/admin' : '/kasir')
  const staff = await (await getStore()).getStaffById(s.sid)
  if (!staff || !staff.is_active) redirect('/login')
  return s
}

export class AuthError extends Error {}

/** Untuk server action: lempar AuthError (ditangkap wrapper `guard`) kalau tidak berhak. */
export async function requireStaffAction(roles: Role[] = ['admin', 'cashier']): Promise<SessionPayload> {
  const s = await getSession()
  if (!s) throw new AuthError('Sesi habis, silakan masuk lagi.')
  if (!roles.includes(s.role)) throw new AuthError('Kamu tidak punya akses untuk ini.')
  const staff = await (await getStore()).getStaffById(s.sid)
  if (!staff || !staff.is_active) throw new AuthError('Akun tidak aktif.')
  return s
}
