'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { IconX } from '@/components/icons'

const KEY = 'pr_install_dismissed'
const HIDE_DAYS = 7
const STAFF_PATHS = /^\/(kasir|admin|login)(\/|$)/

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

const rememberDismissed = () => {
  try {
    localStorage.setItem(KEY, String(Date.now()))
  } catch {
    /* penyimpanan diblokir: banner boleh muncul lagi nanti */
  }
}

/** Banner "Install App" di bagian bawah halaman publik (HP saja, hanya kalau belum terpasang). */
export default function InstallPrompt() {
  const path = usePathname()
  const [mode, setMode] = useState<'ios' | 'android' | null>(null)
  const [evt, setEvt] = useState<InstallEvent | null>(null)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      const t = Number(localStorage.getItem(KEY))
      if (t && Date.now() - t < HIDE_DAYS * 86_400_000) return
    } catch {
      /* lanjut tanpa ingatan */
    }
    const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
    if (standalone || !window.matchMedia('(pointer: coarse)').matches) return

    const ua = navigator.userAgent
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
    let timer: ReturnType<typeof setTimeout> | undefined
    const show = (m: 'ios' | 'android') => {
      setMode(m)
      timer = setTimeout(() => setOpen(true), 2500)
    }
    if (ios) show('ios')

    const onPrompt = (e: Event) => {
      e.preventDefault() // tahan prompt bawaan browser, kita tampilkan lewat banner
      setEvt(e as InstallEvent)
      show('android')
    }
    const onInstalled = () => setOpen(false)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  if (!open || !mode || STAFF_PATHS.test(path)) return null

  const close = () => {
    rememberDismissed()
    setOpen(false)
  }
  const install = async () => {
    if (!evt) return
    await evt.prompt()
    const { outcome } = await evt.userChoice
    if (outcome === 'dismissed') rememberDismissed()
    setEvt(null)
    setOpen(false)
  }
  return <InstallBanner mode={mode} onClose={close} onInstall={install} />
}

/** Tampilan banner saja, dipisah supaya bisa dites dan dilihat tanpa logika deteksi. */
export function InstallBanner({ mode, onClose, onInstall }: { mode: 'ios' | 'android'; onClose: () => void; onInstall: () => void }) {
  return (
    <div role="dialog" aria-label="Pasang aplikasi" className="pop fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink p-3 pr-2 text-white shadow-2xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/apple-touch-icon.png" alt="" width={48} height={48} className="shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-lg font-bold leading-tight">Pasang Aplikasi</p>
        {mode === 'ios' ? (
          <p className="text-sm text-white/80">
            Ketuk{' '}
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="tombol Bagikan" className="-mt-0.5 inline">
              <path d="M12 3v12M8 7l4-4 4 4M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
            </svg>{' '}
            lalu <strong className="font-bold text-white">“Tambahkan ke Layar Utama”</strong>
          </p>
        ) : (
          <p className="text-sm text-white/80">Buka lebih cepat dari layar utama HP.</p>
        )}
      </div>
      {mode === 'android' && (
        <button type="button" onClick={onInstall} className="shrink-0 rounded-full bg-white px-4 py-2 text-sm font-bold text-ink">Pasang</button>
      )}
      <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/80 hover:bg-white/10"><IconX size={20} /></button>
    </div>
  )
}
