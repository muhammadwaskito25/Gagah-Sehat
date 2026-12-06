'use client'

import { useRef, useState } from 'react'

/** Foto geser (swipe di HP, panah di laptop). Satu foto saja juga bisa: panah dan titik otomatis tidak muncul. */
export default function PhotoSlider({
  photos,
  alt,
  className = 'aspect-[4/3]',
  badge,
  children,
}: {
  photos: string[]
  alt: string
  /** Kelas untuk ukuran/rasio tiap foto, mis. 'aspect-square sm:aspect-[16/9]'. */
  className?: string
  /** Label kecil di pojok kiri atas foto, mis. harga. */
  badge?: React.ReactNode
  /** Tulisan yang ditempel di bagian bawah foto. */
  children?: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(0)
  const many = photos.length > 1

  const go = (n: number) => {
    const el = ref.current
    if (!el) return
    const target = Math.max(0, Math.min(photos.length - 1, n))
    el.scrollTo({ left: target * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="relative overflow-hidden rounded-chunk bg-ink-100">
      {photos.length === 0 && <div aria-hidden="true" className={`${className} w-full bg-gradient-to-br from-grape-600 via-grape to-ink`} />}
      <div
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget
          setIndex(Math.round(el.scrollLeft / el.clientWidth))
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((src, n) => (
          <div key={src} className={`${className} w-full shrink-0 snap-center`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt={many ? `${alt} (${n + 1} dari ${photos.length})` : alt} loading={n === 0 ? 'eager' : 'lazy'} className="h-full w-full object-cover" />
          </div>
        ))}
      </div>

      {badge && <div className="pointer-events-none absolute left-3 top-3">{badge}</div>}

      {children && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-ink/90 via-ink/55 to-transparent px-5 pb-5 pt-24 text-white sm:px-7 sm:pb-7">
          {children}
        </div>
      )}

      {many && (
        <>
          <button type="button" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Foto sebelumnya"
            className="absolute left-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white disabled:opacity-40 sm:grid">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6" /></svg>
          </button>
          <button type="button" onClick={() => go(index + 1)} disabled={index === photos.length - 1} aria-label="Foto berikutnya"
            className="absolute right-3 top-1/2 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink shadow-sm hover:bg-white disabled:opacity-40 sm:grid">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6" /></svg>
          </button>
          <div className="absolute right-3 top-3 flex gap-1.5 rounded-full bg-ink/40 px-2.5 py-2 backdrop-blur-sm">
            {photos.map((src, n) => (
              <button key={src} type="button" onClick={() => go(n)} aria-label={`Foto ${n + 1}`} aria-current={n === index}
                className={`h-2 rounded-full transition-all ${n === index ? 'w-5 bg-white' : 'w-2 bg-white/60'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
