import Link from 'next/link'
import AddToHome from '@/components/AddToHome'
import { IconChat, IconPin } from '@/components/icons'
import { phoneDisplay, waLink } from '@/lib/format'
import type { Settings } from '@/lib/types'

export default function SiteFooter({ settings }: { settings: Settings }) {
  return (
    <footer className="mt-16 border-t border-ink-200 bg-ink text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-8 px-5 py-10">
        <div>
          <p className="font-display text-2xl font-bold">{settings.brand_name}</p>
          {settings.address && <p className="mt-2 flex max-w-sm items-start gap-2 text-white/80"><IconPin size={18} className="mt-1 shrink-0" />{settings.address}</p>}
        </div>
        <div className="flex flex-wrap gap-3">
          {settings.whatsapp && (
            <a className="btn-soft" href={waLink(settings.whatsapp)} target="_blank" rel="noopener noreferrer"><IconChat size={18} /> {phoneDisplay(settings.whatsapp.replace(/[^0-9]/g, ''))}</a>
          )}
          <Link href="/login" className="rounded-full border border-white/30 px-4 py-2.5 text-sm font-bold text-white/80 hover:border-white">Masuk staf</Link>
        </div>
      </div>
      <AddToHome />
    </footer>
  )
}
