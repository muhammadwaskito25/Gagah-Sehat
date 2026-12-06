import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Figtree } from 'next/font/google'
import './globals.css'
import { getPublicInfo } from '@/lib/server/booking'

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' })
const body = Figtree({ subsets: ['latin'], variable: '--font-body', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  let name = 'Ruang Main'
  let tagline = 'Private room buat main bareng'
  try {
    const { settings } = await getPublicInfo()
    name = settings.brand_name
    tagline = settings.tagline || tagline
  } catch {
    /* database belum siap: pakai nama bawaan */
  }
  return {
    title: { default: `${name} — ${tagline}`, template: `%s · ${name}` },
    description: `Booking private room online: TV 55 inch, PS5, karaoke, dan board games. Pilih paket, pilih jam, bayar di tempat.`,
    applicationName: name,
    appleWebApp: { capable: true, title: name, statusBarStyle: 'default' },
  }
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#5A3CF0' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh font-sans">{children}</body>
    </html>
  )
}
