'use client'

import { useEffect, type ReactNode } from 'react'
import { IconX } from '@/components/icons'

export default function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="pop max-h-[92vh] w-full overflow-y-auto rounded-t-chunk border-2 border-ink bg-white p-6 shadow-sticker sm:max-w-md sm:rounded-chunk">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="grid h-10 w-10 place-items-center rounded-full hover:bg-ink-100"><IconX size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}
