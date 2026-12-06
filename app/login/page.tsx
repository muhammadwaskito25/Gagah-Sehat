import Link from 'next/link'
import { redirect } from 'next/navigation'
import { LogoMark } from '@/components/Brand'
import { getSession } from '@/lib/server/auth'
import { getStore } from '@/lib/server/store'
import LoginForm from './LoginForm'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  const s = await getSession()
  if (s) redirect(s.role === 'admin' ? '/admin' : '/kasir')
  const settings = await (await getStore()).getSettings()
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3">
          <LogoMark size={44} />
          <div>
            <p className="font-display text-2xl font-extrabold leading-none">{settings.brand_name}</p>
            <p className="mt-1 text-sm font-semibold text-ink-500">Masuk untuk kasir dan admin</p>
          </div>
        </div>
        <div className="rounded-chunk border-2 border-ink bg-white p-6 shadow-sticker">
          <LoginForm />
        </div>
        <Link href="/" className="mt-6 inline-block text-sm font-bold text-ink-500 hover:text-ink">Kembali ke halaman booking</Link>
      </div>
    </main>
  )
}
