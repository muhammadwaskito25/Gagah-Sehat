import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, Figtree } from 'next/font/google'
import './globals.css'
import InstallPrompt from '@/components/InstallPrompt'
import { getPublicInfo } from '@/lib/server/booking'

const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display', display: 'swap' })
const body = Figtree({ subsets: ['latin'], variable: '--font-body', display: 'swap' })

export async function generateMetadata(): Promise<Metadata> {
  let name = 'Playroom'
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
    icons: { icon: '/icon-192.png', apple: '/apple-touch-icon.png' },
  }
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#5A3CF0' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${display.variable} ${body.variable}`}>
      <body className="min-h-dvh font-sans">
        {children}
        <InstallPrompt />
      </body>
    </html>
  )
}
