'use client'

import { useCallback, useEffect, useState } from 'react'
import { reportAction, todayAction, type Report } from '@/app/actions/admin'
import { downloadCsv } from '@/lib/csv'
import { dateShort, durationLabel, rupiah } from '@/lib/format'
import { addDays } from '@/lib/slots'
import { bookingTotal, type PayMethod } from '@/lib/types'

const METHOD: Record<PayMethod, string> = { cash: 'Tunai', qris: 'QRIS', debit: 'Debit', transfer: 'Transfer' }
const RANGES = [
  { id: '7', label: '7 hari' },
  { id: '30', label: '30 hari' },
  { id: 'month', label: 'Bulan ini' },
] as const

export default function Dashboard() {
  const [today, setToday] = useState('')
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('7')
  const [rep, setRep] = useState<Report | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    void todayAction().then((r) => (r.ok ? setToday(r.data) : setError(r.error)))
  }, [])

  const load = useCallback(async () => {
    if (!today) return
    const to = today
    const from = range === 'month' ? today.slice(0, 8) + '01' : addDays(today, -(Number(range) - 1))
    setRep(null)
    const r = await reportAction(from, to)
    if (r.ok) setRep(r.data)
    else setError(r.error)
  }, [today, range])
  useEffect(() => { void load() }, [load])

  const maxRev = Math.max(1, ...(rep?.days.map((d) => d.revenue) ?? [1]))
  const done = rep ? (rep.by_status.done ?? 0) : 0
  const totalMins = rep?.days.reduce((s, d) => s + d.booked_mins, 0) ?? 0
  const openMins = rep?.days.reduce((s, d) => s + d.open_mins, 0) ?? 0
  const occupancy = openMins ? Math.round((totalMins / openMins) * 100) : 0

  const exportCsv = () => {
    if (!rep) return
    downloadCsv(`booking-${rep.from}_${rep.to}.csv`, [
      ['Kode', 'Tanggal', 'Mulai', 'Selesai', 'Nama', 'Telepon', 'Orang', 'Paket', 'Sumber', 'Status', 'Harga', 'Tambahan', 'Diskon', 'Total', 'Lunas', 'Metode', 'Catatan'],
      ...rep.bookings.map((b) => [b.code, b.date, b.start_min, b.end_min, b.customer_name, b.phone, b.pax, b.package_name, b.source, b.status, b.price, b.extra_price, b.discount, bookingTotal(b), b.paid ? 'ya' : 'tidak', b.pay_method ?? '', b.notes]),
    ])
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Ringkasan</h1>
        <div className="flex flex-wrap gap-2">
          {RANGES.map((r) => (
            <button key={r.id} onClick={() => setRange(r.id)} aria-pressed={range === r.id} className={`rounded-full border-2 px-4 py-2 text-sm font-extrabold ${range === r.id ? 'border-ink bg-lemon' : 'border-ink-200 bg-white'}`}>{r.label}</button>
          ))}
          <button className="btn-soft !py-2" onClick={exportCsv} disabled={!rep}>Unduh CSV</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

      {!rep ? <p className="mt-10 text-ink-500">Memuat…</p> : (
        <>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card label="Pemasukan" value={rupiah(rep.revenue)} sub={`${rep.paid_count} transaksi lunas`} tint="bg-mint-100" />
            <Card label="Sesi" value={String(done + (rep.by_status.playing ?? 0) + (rep.by_status.booked ?? 0))} sub={`${done} selesai`} tint="bg-grape-100" />
            <Card label="Keterisian" value={`${occupancy}%`} sub={`${durationLabel(totalMins) } dari ${durationLabel(openMins)} jam buka`} tint="bg-lemon-100" />
            <Card label="Online vs walk-in" value={`${rep.by_source.online} / ${rep.by_source.walkin}`} sub={`${(rep.by_status.cancelled ?? 0) + (rep.by_status.no_show ?? 0)} batal atau tidak datang`} tint="bg-bubblegum-100" />
          </div>
          {rep.unpaid_done > 0 && <p className="mt-4 rounded-xl bg-tangerine-100 p-3 text-sm font-bold">{rep.unpaid_done} sesi sudah selesai tetapi belum tercatat bayar. Cek di menu Booking.</p>}

          <section className="mt-8 rounded-chunk border-2 border-ink bg-white p-5">
            <h2 className="font-display text-xl font-extrabold">Pemasukan per hari</h2>
            <div className="mt-4 flex h-44 items-end gap-1 overflow-x-auto" role="img" aria-label="Grafik pemasukan per hari">
              {rep.days.map((d) => (
                <div key={d.date} className="group flex min-w-[22px] flex-1 flex-col items-center justify-end gap-1" title={`${dateShort(d.date)}: ${rupiah(d.revenue)}`}>
                  <div className="w-full rounded-t-md bg-grape" style={{ height: `${Math.max(d.revenue ? 4 : 1, (d.revenue / maxRev) * 100)}%`, opacity: d.revenue ? 1 : 0.2 }} />
                  <span className="text-[10px] font-semibold text-ink-500">{d.date.slice(8)}</span>
                </div>
              ))}
            </div>
          </section>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <section className="rounded-chunk border-2 border-ink bg-white p-5">
              <h2 className="font-display text-xl font-extrabold">Metode pembayaran</h2>
              <ul className="mt-3 divide-y divide-ink-100">
                {(Object.keys(METHOD) as PayMethod[]).map((m) => (
                  <li key={m} className="flex justify-between py-2.5"><span className="font-semibold">{METHOD[m]}</span><span className="font-bold">{rupiah(rep.by_method[m])}</span></li>
                ))}
              </ul>
            </section>
            <section className="rounded-chunk border-2 border-ink bg-white p-5">
              <h2 className="font-display text-xl font-extrabold">Paket terlaris</h2>
              {rep.top_packages.length === 0 ? <p className="mt-3 text-ink-500">Belum ada transaksi di rentang ini.</p> : (
                <ul className="mt-3 divide-y divide-ink-100">
                  {rep.top_packages.map((p) => (
                    <li key={p.name} className="flex justify-between py-2.5"><span className="font-semibold">{p.name} <span className="text-ink-500">×{p.count}</span></span><span className="font-bold">{rupiah(p.revenue)}</span></li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function Card({ label, value, sub, tint }: { label: string; value: string; sub: string; tint: string }) {
  return (
    <div className={`rounded-chunk border-2 border-ink p-5 ${tint}`}>
      <p className="text-sm font-bold text-ink-700">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold">{value}</p>
      <p className="mt-1 text-xs font-semibold text-ink-700">{sub}</p>
    </div>
  )
}
