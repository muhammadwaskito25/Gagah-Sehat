'use client'

import { useRef, useState } from 'react'
import { addPhotoAction, makeMainPhotoAction, removePhotoAction } from '@/app/actions/admin'
import { IconPlus } from '@/components/icons'

const MAX = 8

/** Perkecil foto di browser dulu (sisi terpanjang 1600 px, JPEG) supaya upload cepat dan hemat kuota. */
async function shrink(file: File): Promise<File> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height))
  const w = Math.round(bmp.width * scale)
  const h = Math.round(bmp.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas')
  ctx.drawImage(bmp, 0, 0, w, h)
  bmp.close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.82))
  if (!blob) throw new Error('blob')
  return new File([blob], 'foto.jpg', { type: 'image/jpeg' })
}

export default function PhotoManager({ initial }: { initial: string[] }) {
  const [photos, setPhotos] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [err, setErr] = useState('')
  const input = useRef<HTMLInputElement>(null)

  const upload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setErr('')
    setBusy(true)
    const list = Array.from(files)
    for (let i = 0; i < list.length; i++) {
      setStatus(`Mengunggah ${i + 1} dari ${list.length}…`)
      try {
        const fd = new FormData()
        fd.append('photo', await shrink(list[i]))
        const r = await addPhotoAction(fd)
        if (r.ok) setPhotos(r.data)
        else {
          setErr(r.error)
          break
        }
      } catch {
        setErr('Foto ini tidak bisa dibaca. Pakai file JPG, PNG, atau WebP.')
        break
      }
    }
    setStatus('')
    setBusy(false)
    if (input.current) input.current.value = ''
  }

  const run = async (fn: () => ReturnType<typeof removePhotoAction>) => {
    setErr('')
    setBusy(true)
    const r = await fn()
    if (r.ok) setPhotos(r.data)
    else setErr(r.error)
    setBusy(false)
  }

  return (
    <div className="max-w-3xl">
      <h1 className="font-display text-4xl font-bold tracking-tight">Foto ruangan</h1>
      <p className="mt-2 text-ink-700">Foto ini tampil di beranda (bisa digeser) dan di halaman Pesan. Foto dengan label Utama muncul paling depan.</p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <label className={`btn-primary cursor-pointer ${busy || photos.length >= MAX ? 'pointer-events-none opacity-60' : ''}`}>
          <IconPlus size={18} /> Tambah foto
          <input ref={input} type="file" accept="image/*" multiple className="sr-only" disabled={busy || photos.length >= MAX} onChange={(e) => void upload(e.target.files)} />
        </label>
        <span className="text-sm font-semibold text-ink-500">{status || `${photos.length} dari ${MAX} foto`}</span>
      </div>
      {err && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}

      {photos.length === 0 ? (
        <p className="mt-6 rounded-xl bg-ink-100 p-4 text-sm font-semibold text-ink-700">Belum ada foto. Sementara ini situs memakai foto contoh. Klik Tambah foto untuk memakai fotomu sendiri.</p>
      ) : (
        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((src, i) => (
            <li key={src} className="overflow-hidden rounded-2xl border border-ink-200 bg-white">
              <div className="relative aspect-[4/3] bg-ink-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={`Foto ${i + 1}`} className="h-full w-full object-cover" />
                {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-grape px-2.5 py-1 text-xs font-bold text-white">Utama</span>}
              </div>
              <div className="flex gap-2 p-2">
                {i > 0 && (
                  <button type="button" disabled={busy} className="btn-soft flex-1 !px-2 !py-1.5 !text-xs" onClick={() => void run(() => makeMainPhotoAction(src))}>
                    Jadikan utama
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  className="btn-danger flex-1 !px-2 !py-1.5 !text-xs"
                  onClick={() => { if (window.confirm('Hapus foto ini?')) void run(() => removePhotoAction(src)) }}
                >
                  Hapus
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
