'use client'

import { useCallback, useEffect, useMemo, useState, useTransition } from 'react'
import { reportAction, todayAction } from '@/app/actions/admin'
import { setBookingStatusAction, unpayBookingAction } from '@/app/actions/staff'
import { dateShort, phoneDisplay, rupiah, timeRange } from '@/lib/format'
import { addDays } from '@/lib/slots'
import { bookingTotal, type Booking, type BookingStatus } from '@/lib/types'

const ST: Record<BookingStatus, string> = { booked: 'Terjadwal', playing: 'Sedang main', done: 'Selesai', cancelled: 'Batal', no_show: 'Tidak datang' }

export default function BookingTable() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [rows, setRows] = useState<Booking[] | null>(null)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'all' | BookingStatus>('all')
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  useEffect(() => {
    void todayAction().then((r) => {
      if (r.ok) { setFrom(addDays(r.data, -7)); setTo(addDays(r.data, 14)) } else setError(r.error)
    })
  }, [])

  const load = useCallback(async () => {
    if (!from || !to) return
    const r = await reportAction(from, to)
    if (r.ok) { setRows(r.data.bookings); setError('') } else setError(r.error)
  }, [from, to])
  useEffect(() => { void load() }, [load])

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    return (rows ?? [])
      .filter((b) => (status === 'all' || b.status === status) && (!s || [b.customer_name, b.phone, b.code, b.package_name].join(' ').toLowerCase().includes(s)))
      .sort((a, b) => (a.date === b.date ? b.start_min - a.start_min : a.date < b.date ? 1 : -1))
  }, [rows, q, status])

  const act = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn()
      if (!r.ok) setError(r.error ?? 'Gagal.')
      await load()
    })

  return (
    <div>
      <h1 className="font-display text-4xl font-extrabold tracking-tight">Booking</h1>
      <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_1.4fr_1fr]">
        <div><label className="label" htmlFor="f">Dari</label><input id="f" type="date" className="field" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label className="label" htmlFor="t">Sampai</label><input id="t" type="date" className="field" value={to} onChange={(e) => setTo(e.target.value)} /></div>
        <div><label className="label" htmlFor="q">Cari</label><input id="q" className="field" placeholder="Nama, nomor, atau kode" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        <div>
          <label className="label" htmlFor="s">Status</label>
          <select id="s" className="field" value={status} onChange={(e) => setStatus(e.target.value as 'all' | BookingStatus)}>
            <option value="all">Semua</option>
            {(Object.keys(ST) as BookingStatus[]).map((k) => <option key={k} value={k}>{ST[k]}</option>)}
          </select>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

      <div className="mt-6 overflow-x-auto rounded-chunk border-2 border-ink bg-white">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b-2 border-ink bg-ink-100 text-xs font-extrabold">
            <tr><th className="p-3">Jadwal</th><th className="p-3">Pelanggan</th><th className="p-3">Paket</th><th className="p-3">Status</th><th className="p-3 text-right">Total</th><th className="p-3">Bayar</th><th className="p-3" /></tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {rows === null && <tr><td colSpan={7} className="p-6 text-ink-500">Memuat…</td></tr>}
            {rows !== null && shown.length === 0 && <tr><td colSpan={7} className="p-6 text-ink-500">Tidak ada booking yang cocok.</td></tr>}
            {shown.map((b) => (
              <tr key={b.id} className="align-top">
                <td className="p-3"><div className="font-bold">{dateShort(b.date)}</div><div className="text-ink-700">{timeRange(b.start_min, b.end_min)}</div></td>
                <td className="p-3"><div className="font-bold">{b.customer_name}</div><div className="text-ink-700">{b.phone ? phoneDisplay(b.phone) : '-'} · {b.pax} orang</div><div className="font-mono text-xs text-ink-500">{b.code} · {b.source === 'online' ? 'online' : 'walk-in'}</div></td>
                <td className="p-3">{b.package_name}</td>
                <td className="p-3"><span className="chip bg-ink-100">{ST[b.status]}</span></td>
                <td className="p-3 text-right font-bold">{rupiah(bookingTotal(b))}</td>
                <td className="p-3">{b.paid ? <span className="chip bg-mint-100">Lunas</span> : <span className="chip bg-bubblegum-100">Belum</span>}</td>
                <td className="p-3">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {b.paid && <button className="btn-ghost !px-3 !py-1.5 !text-xs" disabled={pending} onClick={() => window.confirm('Batalkan pembayaran booking ini?') && act(() => unpayBookingAction(b.id))}>Batalkan bayar</button>}
                    {(b.status === 'booked' || b.status === 'playing') && <button className="btn-danger !px-3 !py-1.5 !text-xs" disabled={pending} onClick={() => window.confirm(`Batalkan booking ${b.customer_name}?`) && act(() => setBookingStatusAction(b.id, 'cancelled', 'Dibatalkan admin'))}>Batalkan</button>}
                    {(b.status === 'cancelled' || b.status === 'no_show') && <button className="btn-soft !px-3 !py-1.5 !text-xs" disabled={pending} onClick={() => act(() => setBookingStatusAction(b.id, 'booked'))}>Pulihkan</button>}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-ink-500">{shown.length} booking ditampilkan.</p>
    </div>
  )
}
