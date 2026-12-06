import { BrandLink } from '@/components/Brand'
import { IconChat } from '@/components/icons'
import { waLink } from '@/lib/format'

/** Tampil saat server belum bisa membaca database: menunjukkan apa yang kurang, tanpa membocorkan nilai rahasia. */
export function SetupProblem({ message }: { message: string }) {
  const env: [string, boolean][] = [
    ['SUPABASE_URL (atau NEXT_PUBLIC_SUPABASE_URL)', !!(process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL)],
    ['SUPABASE_SERVICE_ROLE_KEY', !!process.env.SUPABASE_SERVICE_ROLE_KEY],
    ['SESSION_SECRET (min. 16 karakter)', (process.env.SESSION_SECRET ?? '').length >= 16],
    ['ADMIN_USERNAME', !!process.env.ADMIN_USERNAME],
    ['ADMIN_PASSWORD', !!process.env.ADMIN_PASSWORD],
  ]
  return (
    <main className="grid min-h-screen place-items-center px-5 py-10">
      <div className="w-full max-w-lg rounded-chunk border border-ink-200 bg-white p-6 shadow-sticker">
        <h1 className="font-display text-2xl font-bold">Database belum siap</h1>
        <p className="mt-2 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{message}</p>
        <ul className="mt-4 space-y-1.5 text-sm">
          {env.map(([k, v]) => (
            <li key={k} className="flex items-center gap-2 font-semibold">
              <span className={`grid h-5 w-5 place-items-center rounded-full text-xs font-bold ${v ? 'bg-mint text-ink' : 'bg-danger text-white'}`}>{v ? '✓' : '!'}</span>
              {k}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-ink-700">Tanda ! berarti variabel itu belum terbaca untuk environment deployment ini (Production atau Preview). Kalau semuanya ✓ tetapi pesan di atas menyebut tabel tidak ditemukan, jalankan <code>supabase/playroom.sql</code> di project Supabase yang sama dengan URL di atas.</p>
      </div>
    </main>
  )
}

/** Tampil saat ruangan atau paket belum diatur admin. */
export function ComingSoon({ name, whatsapp }: { name: string; whatsapp: string }) {
  return (
    <main className="grid min-h-screen place-items-center px-5">
      <div className="max-w-md text-center">
        <BrandLink name={name} />
        <h1 className="mt-8 font-display text-3xl font-bold">Booking online segera dibuka</h1>
        <p className="mt-3 text-ink-700">Ruangan atau paket belum diatur. Silakan hubungi kami langsung.</p>
        {whatsapp && (
          <a className="btn-primary mt-6" href={waLink(whatsapp)} target="_blank" rel="noopener noreferrer">
            <IconChat size={18} /> Chat WhatsApp
          </a>
        )}
      </div>
    </main>
  )
}
