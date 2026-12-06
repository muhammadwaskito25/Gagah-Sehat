import { NextResponse, type NextRequest } from 'next/server'
import { SESSION_COOKIE, verifySession } from '@/lib/session'

// Penjaga cepat untuk /kasir dan /admin. Pengecekan penuh (akun masih aktif, peran) tetap dilakukan di server.
export async function middleware(req: NextRequest) {
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value)
  const { pathname } = req.nextUrl
  if (!session) {
    const url = req.nextUrl.clone()
    url.pathname = '/login'
    url.search = ''
    return NextResponse.redirect(url)
  }
  if (pathname.startsWith('/admin') && session.role !== 'admin') {
    const url = req.nextUrl.clone()
    url.pathname = '/kasir'
    return NextResponse.redirect(url)
  }
  return NextResponse.next()
}

export const config = { matcher: ['/kasir/:path*', '/admin/:path*'] }
