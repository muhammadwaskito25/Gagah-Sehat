/** Sesi staf: cookie bertanda tangan HMAC (Web Crypto, jalan di Edge middleware dan Node). */
import type { Role } from './types'

export const SESSION_COOKIE = 'pr_session'
export const SESSION_TTL_SECONDS = 60 * 60 * 12 // 12 jam

export interface SessionPayload {
  sid: string
  role: Role
  name: string
  exp: number // epoch detik
}

const enc = new TextEncoder()

export function sessionSecret(): string | null {
  const s = process.env.SESSION_SECRET
  if (s && s.length >= 16) return s
  if (process.env.NODE_ENV !== 'production') return 'dev-only-secret-not-for-production'
  return null
}

const b64url = (bytes: ArrayBuffer | Uint8Array): string => {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)
  let s = ''
  for (const b of arr) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const fromB64url = (s: string): Uint8Array => {
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : ''
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + pad)
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}

async function hmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export async function signSession(p: SessionPayload): Promise<string | null> {
  const secret = sessionSecret()
  if (!secret) return null
  const body = b64url(enc.encode(JSON.stringify(p)))
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), enc.encode(body))
  return `${body}.${b64url(sig)}`
}

export async function verifySession(token: string | undefined | null): Promise<SessionPayload | null> {
  const secret = sessionSecret()
  if (!token || !secret) return null
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  try {
    const ok = await crypto.subtle.verify('HMAC', await hmacKey(secret), fromB64url(sig) as BufferSource, enc.encode(body))
    if (!ok) return null
    const p = JSON.parse(new TextDecoder().decode(fromB64url(body))) as SessionPayload
    if (typeof p.exp !== 'number' || p.exp < Math.floor(Date.now() / 1000)) return null
    return p
  } catch {
    return null
  }
}
