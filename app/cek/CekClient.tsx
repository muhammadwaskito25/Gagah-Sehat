'use client'

import { useState, useTransition } from 'react'
import { cancelBookingAction, lookupBookingsAction, type MyBooking } from '@/app/actions/public'
import { IconChat } from '@/components/icons'
import { dateLong, durationLabel, rupiah, timeRange, waLink } from '@/lib/format'
import type { BookingStatus } from '@/lib/types'

const STATUS: Record<BookingStatus, { label: string; cls: string }> = {
  booked: { label: 'Terjadwal', cls: 'bg-mint-100' },
  playing: { label: 'Sedang main', cls: 'bg-lemon-100' },
  done: { label: 'Selesai', cls: 'bg-ink-100' },
  cancelled: { label: 'Dibatalkan', cls: 'bg-danger-100' },
  no_show: { label: 'Tidak datang', cls: 'bg-ink-100' },
}

export default function CekClient({ whatsapp }: { whatsapp: string }) {
  const [phone, setPhone] = useState('')
  const [list, setList] = useState<MyBooking[] | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()
  const [busyCode, setBusyCode] = useState('')

  const search = (e?: React.FormEvent) => {
    e?.preventDefault()
    setError('')
    start(async () => {
      const r = await lookupBookingsAction(phone)
      if (r.ok) setList(r.data.bookings)
      else {
        setList(null)
        setError(r.error)
      }
    })
  }

  const cancel = (code: string) => {
    if (!window.confirm('Batalkan booking ini?')) return
    setError('')
    setBusyCode(code)
    start(async () => {
      const r = await cancelBookingAction(code, phone)
      setBusyCode('')
      if (!r.ok) setError(r.error)
      const again = await lookupBookingsAction(phone)
      if (again.ok) setList(again.data.bookings)
    })
  }

  return (
    <>
      <form onSubmit={search} className="mt-8 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="cek-wa" className="sr-only">Nomor WhatsApp</label>
        <input id="cek-wa" className="field flex-1" inputMode="tel" autoComplete="tel" placeholder="08123456789" value={phone} onChange={(e) => setPhone(e.target.value)} required />
        <button className="btn-primary" disabled={pending || !phone.trim()}>{pending && !busyCode ? 'Mencari…' : 'Cari booking'}</button>
      </form>

      {error && <p role="alert" className="mt-5 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

      {list && list.length === 0 && (
        <p className="mt-8 rounded-chunk border border-dashed border-ink-300 p-6 text-ink-700">Belum ada booking mendatang untuk nomor ini. Cek lagi angkanya, atau buat booking baru dari beranda.</p>
      )}

      <ul className="mt-8 space-y-4">
        {list?.map((b) => {
          const st = STATUS[b.status]
          return (
            <li key={b.code} className="rounded-chunk border border-ink-200 bg-white p-5 shadow-sticker-sm">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-display text-3xl font-bold tracking-[0.1em]">{b.code}</p>
                  <p className="mt-1 font-bold">{dateLong(b.date)}</p>
                  <p className="text-ink-700">{timeRange(b.start_min, b.end_min)} · {b.room_name ? `${b.room_name} · ` : ''}{b.package_name} ({durationLabel(b.end_min - b.start_min)}) · {rupiah(b.price)}</p>
                  {b.promo_name && b.promo_discount ? <p className="text-sm font-bold text-grape-600">Promo {b.promo_name}: hemat {rupiah(b.promo_discount)}</p> : null}
                </div>
                <span className={`rounded-full border border-ink-200 px-3 py-1 text-xs font-bold ${st.cls}`}>{st.label}</span>
              </div>
              {b.status === 'booked' && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {b.can_cancel ? (
                    <button type="button" className="btn-danger" disabled={pending} onClick={() => cancel(b.code)}>{busyCode === b.code ? 'Membatalkan…' : 'Batalkan booking'}</button>
                  ) : (
                    <>
                      <p className="w-full text-sm text-ink-500">Sudah terlalu dekat dengan jam mulai, jadi tidak bisa dibatalkan online.</p>
                      {whatsapp && (
                        <a className="btn-soft" target="_blank" rel="noopener noreferrer" href={waLink(whatsapp, `Halo, saya mau tanya booking ${b.code}.`)}><IconChat size={18} /> Hubungi kami</a>
                      )}
                    </>
                  )}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
