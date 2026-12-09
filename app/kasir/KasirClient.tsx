'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import {
  createWalkinAction, extendBookingAction, kasirLoadAction, logoutAction, payBookingAction,
  setBookingStatusAction, unpayBookingAction, updateBookingNotesAction, type KasirData,
} from '@/app/actions/staff'
import { LogoMark } from '@/components/Brand'
import { IconBell, IconChat, IconClock, IconLogout, IconPlus, IconUsers } from '@/components/icons'
import Modal from '@/components/ui/Modal'
import { priceWithPromo } from '@/lib/promo'
import { packagesForRoom } from '@/lib/rooms'
import { waTemplates } from '@/lib/waTemplates'
import { addDays, minToHHMM } from '@/lib/slots'
import { dateLong, dateShort, durationLabel, phoneDisplay, rupiah, timeRange, waLink } from '@/lib/format'
import { bookingTotal, type Booking, type BookingStatus, type PayMethod, type Pkg } from '@/lib/types'

const POLL_MS = 15_000

const STATUS_UI: Record<BookingStatus, { label: string; cls: string }> = {
  booked: { label: 'Terjadwal', cls: 'bg-grape-100 text-grape-600' },
  playing: { label: 'Sedang main', cls: 'bg-lemon-100 text-ink' },
  done: { label: 'Selesai', cls: 'bg-mint-100 text-ink' },
  cancelled: { label: 'Batal', cls: 'bg-danger-100 text-danger' },
  no_show: { label: 'Tidak datang', cls: 'bg-ink-100 text-ink-700' },
}
const PAY_LABEL: Record<PayMethod, string> = { cash: 'Tunai', qris: 'QRIS', debit: 'Debit', transfer: 'Transfer' }

function beep() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AC()
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.connect(g)
    g.connect(ctx.destination)
    o.type = 'sine'
    o.frequency.value = 880
    g.gain.setValueAtTime(0.0001, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.5)
    o.start()
    o.stop(ctx.currentTime + 0.5)
  } catch {
    /* tanpa suara tidak masalah */
  }
}

export default function KasirClient({ staffName, isAdmin, initial = null }: { staffName: string; isAdmin: boolean; initial?: KasirData | null }) {
  const [date, setDate] = useState<string | null>(null)
  const [data, setData] = useState<KasirData | null>(initial)
  const [error, setError] = useState('')
  const [tab, setTab] = useState<'jadwal' | 'mendatang'>('jadwal')
  const [fresh, setFresh] = useState<Booking[]>([]) // booking online baru sejak halaman dibuka
  const [sound, setSound] = useState(false)
  const [modal, setModal] = useState<null | { kind: 'walkin' } | { kind: 'pay' | 'extend' | 'notes' | 'wa'; b: Booking }>(null)
  const [toast, setToast] = useState('')
  const [pending, start] = useTransition()
  const seen = useRef<Set<string> | null>(null)
  const soundRef = useRef(false)
  soundRef.current = sound

  const load = useCallback(async (d: string | null) => {
    const r = await kasirLoadAction(d ?? undefined)
    if (!r.ok) {
      setError(r.error)
      return
    }
    setError('')
    setData(r.data)
    const ids = new Set(r.data.bookings.concat(r.data.upcoming).map((b) => b.id))
    if (seen.current === null) seen.current = ids
    else {
      const news = r.data.bookings.concat(r.data.upcoming).filter((b) => b.source === 'online' && !seen.current!.has(b.id))
      if (news.length) {
        setFresh((f) => [...news, ...f].slice(0, 20))
        if (soundRef.current) beep()
      }
      ids.forEach((i) => seen.current!.add(i))
    }
  }, [])

  useEffect(() => {
    void load(date)
    const t = setInterval(() => void load(date), POLL_MS)
    const onVis = () => document.visibilityState === 'visible' && void load(date)
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [date, load])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 3500)
    return () => clearTimeout(t)
  }, [toast])

  const today = data?.now.date ?? ''
  const viewDate = date ?? today
  const list = useMemo(() => [...(data?.bookings ?? [])].sort((a, b) => a.start_min - b.start_min), [data])
  // Nama ruangan hanya ditampilkan kalau ada lebih dari satu.
  const roomNameOf = (b: Booking) => ((data?.rooms.length ?? 0) > 1 ? data?.rooms.find((r) => r.id === b.room_id)?.name : undefined)
  const stats = useMemo(() => {
    const active = list.filter((b) => b.status === 'booked' || b.status === 'playing')
    const paid = list.filter((b) => b.paid)
    return {
      total: active.length + list.filter((b) => b.status === 'done').length,
      playing: list.filter((b) => b.status === 'playing').length,
      unpaid: list.filter((b) => !b.paid && (b.status === 'playing' || b.status === 'done')).length,
      revenue: paid.reduce((s, b) => s + b.paid_amount, 0),
    }
  }, [list])

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>, okMsg?: string) =>
    start(async () => {
      const r = await fn()
      if (!r.ok) setToast(r.error ?? 'Gagal.')
      else if (okMsg) setToast(okMsg)
      await load(date)
    })

  const setStatus = (b: Booking, s: BookingStatus, msg: string, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return
    run(() => setBookingStatusAction(b.id, s), msg)
  }

  if (!data) {
    return (
      <div className="grid min-h-screen place-items-center px-5 text-center">
        <div>
          <LogoMark size={48} />
          <p className="mt-4 font-bold">{error || 'Memuat jadwal…'}</p>
          {error && <button className="btn-primary mt-4" onClick={() => void load(date)}>Coba lagi</button>}
        </div>
      </div>
    )
  }

  const nowMin = data.now.minutes
  const isToday = viewDate === today

  return (
    <div className="kasir min-h-screen pb-24">
      <header className="sticky top-0 z-30 border-b border-ink-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <LogoMark size={32} label={data.settings.brand_name} />
            <p className="border-l border-ink-200 pl-3 text-xs font-semibold text-ink-500">Kasir · {staffName}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setSound((s) => { const n = !s; if (n) beep(); return n })} aria-pressed={sound} className={`btn ${sound ? 'bg-lemon' : 'bg-ink-100'} !px-3`} title="Bunyi saat ada booking baru">
              <IconBell size={18} /> <span className="hidden sm:inline">{sound ? 'Bunyi aktif' : 'Bunyi mati'}</span>
            </button>
            {isAdmin && <Link href="/admin" className="btn-soft !px-4">Admin</Link>}
            <form action={logoutAction}><button className="btn-ghost !px-3" aria-label="Keluar"><IconLogout size={18} /></button></form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-5">
        {fresh.length > 0 && (
          <div role="status" className="mb-5 flex items-start justify-between gap-3 rounded-2xl border border-ink-200 bg-tangerine-100 p-4">
            <div>
              <p className="font-display text-lg font-bold">{fresh.length} booking online baru</p>
              <p className="text-sm font-semibold text-ink-700">{fresh.slice(0, 3).map((b) => `${b.customer_name} (${dateShort(b.date)} ${minToHHMM(b.start_min)})`).join(', ')}{fresh.length > 3 ? ', …' : ''}</p>
            </div>
            <button className="btn-ink !px-4 !py-2" onClick={() => setFresh([])}>Oke</button>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label="Sesi hari ini" value={String(stats.total)} tint="bg-grape-100" />
          <Stat label="Sedang main" value={String(stats.playing)} tint="bg-lemon-100" />
          <Stat label="Belum bayar" value={String(stats.unpaid)} tint="bg-bubblegum-100" />
          <Stat label="Pemasukan" value={rupiah(stats.revenue)} tint="bg-mint-100" />
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex rounded-full border border-ink-200 bg-white p-1" role="tablist">
            {(['jadwal', 'mendatang'] as const).map((t) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={`rounded-full px-5 py-2 text-sm font-bold ${tab === t ? 'bg-ink text-white' : ''}`}>
                {t === 'jadwal' ? 'Jadwal' : `Mendatang (${data.upcoming.length})`}
              </button>
            ))}
          </div>
          <button type="button" className="btn-primary" onClick={() => setModal({ kind: 'walkin' })}><IconPlus size={18} /> Walk-in</button>
        </div>

        {tab === 'jadwal' ? (
          <>
            <div className="mt-5 flex items-center gap-2">
              <button className="btn-soft !px-4" onClick={() => setDate(addDays(viewDate, -1))} aria-label="Hari sebelumnya">‹</button>
              <div className="min-w-0 flex-1 text-center">
                <p className="font-display text-xl font-bold">{isToday ? 'Hari ini' : dateShort(viewDate)}</p>
                <p className="text-xs font-semibold text-ink-500">{dateLong(viewDate)} · {isToday ? `sekarang ${minToHHMM(nowMin)}` : ''}</p>
              </div>
              <button className="btn-soft !px-4" onClick={() => setDate(addDays(viewDate, 1))} aria-label="Hari berikutnya">›</button>
              {!isToday && <button className="btn-ink !px-4" onClick={() => setDate(null)}>Hari ini</button>}
            </div>

            <ul className="mt-5 space-y-3">
              {list.length === 0 && <li className="rounded-chunk border border-dashed border-ink-300 p-8 text-center text-ink-700">Belum ada booking di tanggal ini. Pelanggan datang tanpa booking? Pakai tombol Walk-in.</li>}
              {list.map((b) => (
                <BookingCard key={b.id} b={b} roomName={roomNameOf(b)} nowMin={isToday ? nowMin : null} disabled={pending} isAdmin={isAdmin}
                  onStatus={setStatus}
                  onPay={() => setModal({ kind: 'pay', b })}
                  onExtend={() => setModal({ kind: 'extend', b })}
                  onNotes={() => setModal({ kind: 'notes', b })}
                  onWa={() => setModal({ kind: 'wa', b })}
                  onUnpay={() => window.confirm('Batalkan pembayaran ini?') && run(() => unpayBookingAction(b.id), 'Pembayaran dibatalkan')} />
              ))}
            </ul>
          </>
        ) : (
          <ul className="mt-5 space-y-3">
            {data.upcoming.length === 0 && <li className="rounded-chunk border border-dashed border-ink-300 p-8 text-center text-ink-700">Belum ada booking untuk hari-hari ke depan.</li>}
            {data.upcoming.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white p-4">
                <div>
                  <p className="font-bold">{dateShort(b.date)} · {timeRange(b.start_min, b.end_min)}</p>
                  <p className="text-sm text-ink-700">{b.customer_name} · {roomNameOf(b) ? `${roomNameOf(b)} · ` : ''}{b.package_name} · {b.pax} orang · <span className="font-mono">{b.code}</span></p>
                </div>
                <div className="flex gap-2">
                  {b.phone && <button type="button" className="btn-soft !px-3" onClick={() => setModal({ kind: 'wa', b })} aria-label="Kirim WhatsApp"><IconChat size={18} /></button>}
                  <button className="btn-danger !px-4" disabled={pending} onClick={() => setStatus(b, 'cancelled', 'Booking dibatalkan', `Batalkan booking ${b.customer_name}?`)}>Batalkan</button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </main>

      {modal?.kind === 'walkin' && <WalkinModal data={data} onClose={() => setModal(null)} onDone={async (m) => { setModal(null); setToast(m); setDate(null); await load(null) }} />}
      {modal?.kind === 'pay' && <PayModal b={modal.b} onClose={() => setModal(null)} onDone={async () => { setModal(null); setToast('Pembayaran dicatat'); await load(date) }} />}
      {modal?.kind === 'extend' && <ExtendModal b={modal.b} onClose={() => setModal(null)} onDone={async () => { setModal(null); setToast('Waktu ditambah'); await load(date) }} />}
      {modal?.kind === 'wa' && <WaModal b={modal.b} brand={data.settings.brand_name} address={data.settings.address} roomName={data.rooms.find((r) => r.id === modal.b.room_id)?.name ?? ''} onClose={() => setModal(null)} />}
      {modal?.kind === 'notes' && <NotesModal b={modal.b} onClose={() => setModal(null)} onDone={async () => { setModal(null); await load(date) }} />}

      {toast && <div role="status" className="pop fixed inset-x-0 bottom-6 z-[60] mx-auto w-fit max-w-[90vw] rounded-full border border-ink-200 bg-ink px-5 py-3 text-sm font-bold text-white shadow-sticker">{toast}</div>}
      {error && <div role="alert" className="fixed inset-x-0 bottom-20 z-[60] mx-auto w-fit max-w-[90vw] rounded-full bg-danger px-5 py-2 text-sm font-bold text-white">{error}</div>}
    </div>
  )
}

function Stat({ label, value, tint }: { label: string; value: string; tint: string }) {
  return (
    <div className={`rounded-2xl border border-ink-200 p-4 ${tint}`}>
      <p className="text-xs font-bold text-ink-700">{label}</p>
      <p className="mt-1 font-display text-2xl font-bold">{value}</p>
    </div>
  )
}

function BookingCard({ b, roomName, nowMin, disabled, isAdmin, onStatus, onPay, onExtend, onNotes, onWa, onUnpay }: {
  b: Booking; roomName?: string; nowMin: number | null; disabled: boolean; isAdmin: boolean
  onStatus: (b: Booking, s: BookingStatus, msg: string, confirmText?: string) => void
  onPay: () => void; onExtend: () => void; onNotes: () => void; onWa: () => void; onUnpay: () => void
}) {
  const st = STATUS_UI[b.status]
  const total = bookingTotal(b)
  const remaining = nowMin !== null && b.status === 'playing' ? b.end_min - nowMin : null
  const late = nowMin !== null && b.status === 'booked' && nowMin > b.start_min + 10
  const over = remaining !== null && remaining < 0
  const dead = b.status === 'cancelled' || b.status === 'no_show'
  return (
    <li className={`rounded-2xl border bg-white p-4 sm:p-5 ${b.status === 'playing' ? 'border-ink-200 shadow-sticker-sm' : 'border-ink-200'} ${dead ? 'opacity-60' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-display text-2xl font-bold">{timeRange(b.start_min, b.end_min)}</span>
            <span className={`chip ${st.cls}`}>{st.label}</span>
            {b.source === 'online' ? <span className="chip bg-tangerine-100 text-ink">Online</span> : <span className="chip bg-ink-100 text-ink-700">Walk-in</span>}
            {b.paid ? <span className="chip bg-mint text-ink">Lunas · {b.pay_method ? PAY_LABEL[b.pay_method] : ''}</span> : !dead && <span className="chip bg-bubblegum-100 text-ink">Belum bayar</span>}
            {late && <span className="chip bg-danger-100 text-danger">Telat {nowMin! - b.start_min} mnt</span>}
          </div>
          <p className="mt-1.5 text-lg font-bold">{b.customer_name} <span className="text-base font-semibold text-ink-500">· {b.pax} <IconUsers size={14} className="inline -mt-0.5" /></span></p>
          <p className="text-sm text-ink-700">{roomName ? `${roomName} · ` : ''}{b.package_name}{b.extra_mins > 0 ? ` (${durationLabel(b.end_min - b.start_min)})` : ''} · <span className="font-mono font-bold">{b.code}</span>{b.phone ? ` · ${phoneDisplay(b.phone)}` : ''}</p>
          {b.notes && <p className="mt-1 rounded-lg bg-lemon-100 px-3 py-1.5 text-sm font-semibold">{b.notes}</p>}
        </div>
        <div className="text-right">
          <p className="font-display text-2xl font-bold">{rupiah(total)}</p>
          {b.discount > 0 && <p className="text-xs font-semibold text-ink-500">diskon {rupiah(b.discount)}</p>}
          {b.promo_name && (b.promo_discount ?? 0) > 0 && <p className="text-xs font-bold text-grape-600" data-testid="promo-line">Promo {b.promo_name} −{rupiah(b.promo_discount!)}</p>}
          {b.extra_mins > 0 && <p className="text-xs font-semibold text-ink-500">+{b.extra_mins} mnt ({rupiah(b.extra_price)})</p>}
          {remaining !== null && (
            <p className={`mt-1 inline-flex items-center gap-1 text-sm font-bold ${over ? 'text-danger' : remaining <= 10 ? 'text-tangerine' : 'text-grape-600'}`}>
              <IconClock size={14} /> {over ? `Lewat ${-remaining} mnt` : `Sisa ${remaining} mnt`}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {b.status === 'booked' && <button className="btn-primary !py-2.5" disabled={disabled} onClick={() => onStatus(b, 'playing', 'Sesi dimulai')}>Mulai main</button>}
        {b.status === 'playing' && <button className="btn-primary !py-2.5" disabled={disabled} onClick={() => onStatus(b, 'done', 'Sesi selesai', over || (remaining ?? 0) <= 0 ? undefined : 'Waktu belum habis. Tetap selesaikan sekarang?')}>Selesai</button>}
        {(b.status === 'booked' || b.status === 'playing') && !b.paid && <button className="btn-soft !py-2.5" disabled={disabled} onClick={onExtend}>+ Waktu</button>}
        {!dead && !b.paid && <button className="btn bg-mint !py-2.5 border border-ink-200" disabled={disabled} onClick={onPay}>Bayar</button>}
        {b.paid && isAdmin && <button className="btn-ghost !py-2.5" disabled={disabled} onClick={onUnpay}>Batalkan bayar</button>}
        {b.status === 'booked' && <button className="btn-ghost !py-2.5" disabled={disabled} onClick={() => onStatus(b, 'no_show', 'Ditandai tidak datang', `Tandai ${b.customer_name} tidak datang?`)}>Tidak datang</button>}
        {(b.status === 'booked' || b.status === 'playing') && <button className="btn-ghost !py-2.5 text-danger" disabled={disabled} onClick={() => onStatus(b, 'cancelled', 'Booking dibatalkan', `Batalkan booking ${b.customer_name}?`)}>Batal</button>}
        {(b.status === 'cancelled' || b.status === 'no_show') && <button className="btn-soft !py-2.5" disabled={disabled} onClick={() => onStatus(b, 'booked', 'Booking dipulihkan')}>Pulihkan</button>}
        {b.status === 'done' && <button className="btn-ghost !py-2.5" disabled={disabled} onClick={() => onStatus(b, 'playing', 'Sesi dibuka lagi')}>Buka lagi</button>}
        <button className="btn-ghost !py-2.5" onClick={onNotes}>Catatan</button>
        {b.phone && <button type="button" className="btn-ghost !py-2.5" onClick={onWa} aria-label="Kirim WhatsApp ke pelanggan"><IconChat size={18} /> WA</button>}
      </div>
    </li>
  )
}

function WalkinModal({ data, onClose, onDone }: { data: KasirData; onClose: () => void; onDone: (msg: string) => Promise<void> }) {
  const [roomId, setRoomId] = useState(data.rooms[0]?.id ?? '')
  const room = data.rooms.find((r) => r.id === roomId) ?? data.rooms[0]
  const roomPkgs = useMemo(() => packagesForRoom(data.packages, roomId), [data.packages, roomId])
  const [pkgId, setPkgId] = useState(packagesForRoom(data.packages, data.rooms[0]?.id ?? '')[0]?.id ?? '')
  const [now, setNow] = useState(true)
  const [time, setTime] = useState(minToHHMM(Math.ceil(data.now.minutes / 15) * 15 % 1440))
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [pax, setPax] = useState(2)
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  const startAt = now ? Math.floor(data.now.minutes / 5) * 5 : (() => { const [h, m] = time.split(':').map(Number); return h * 60 + m })()
  const priceOf = (p: Pkg) => priceWithPromo(data.promos, { roomId, packageId: p.id, date: data.now.date, startMin: startAt, mins: p.duration_mins }, p.price)
  const submit = () =>
    start(async () => {
      setErr('')
      const [h, m] = time.split(':').map(Number)
      const r = await createWalkinAction({ roomId, packageId: pkgId, startMin: h * 60 + m, name, phone, pax, startNow: now })
      if (r.ok) await onDone(now ? 'Sesi walk-in dimulai' : 'Walk-in dijadwalkan')
      else setErr(r.error)
    })
  return (
    <Modal title="Walk-in" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit() }} className="space-y-4">
        {data.rooms.length > 1 && (
          <div>
            <span className="label">Ruangan</span>
            <div className="flex flex-wrap gap-2">
              {data.rooms.map((r) => (
                <button type="button" key={r.id} aria-pressed={r.id === roomId} onClick={() => { setRoomId(r.id); setPax((x) => Math.min(x, r.capacity)); if (!packagesForRoom(data.packages, r.id).some((p) => p.id === pkgId)) setPkgId(packagesForRoom(data.packages, r.id)[0]?.id ?? '') }}
                  className={`btn border ${r.id === roomId ? 'border-grape bg-grape-100 text-grape-600' : 'border-ink-200'}`}>{r.name}</button>
              ))}
            </div>
          </div>
        )}
        <div>
          <span className="label">Paket</span>
          <div className="grid grid-cols-3 gap-2">
            {roomPkgs.map((p) => (
              <button type="button" key={p.id} onClick={() => setPkgId(p.id)} aria-pressed={p.id === pkgId} className={`rounded-xl border p-2.5 text-left ${p.id === pkgId ? 'border-grape bg-grape text-ink' : 'border-ink-200'}`}>
                <span className="block text-sm font-bold">{p.name}</span>
                {(() => { const pp = priceOf(p); return pp.promo ? <span className="block text-xs" data-testid="walkin-promo"><span className="line-through opacity-60">{rupiah(p.price)}</span> {rupiah(pp.price)}</span> : <span className="block text-xs">{rupiah(p.price)}</span> })()}
              </button>
            ))}
          </div>
        </div>
        <div>
          <span className="label">Mulai</span>
          <div className="flex gap-2">
            <button type="button" className={`btn flex-1 border ${now ? 'border-grape bg-grape-100 text-grape-600' : 'border-ink-200'}`} onClick={() => setNow(true)}>Sekarang</button>
            <button type="button" className={`btn flex-1 border ${!now ? 'border-grape bg-grape-100 text-grape-600' : 'border-ink-200'}`} onClick={() => setNow(false)}>Atur jam</button>
          </div>
          {!now && <input type="time" step={300} className="field mt-2" value={time} onChange={(e) => setTime(e.target.value)} required />}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="wn">Nama</label><input id="wn" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Walk-in" maxLength={60} /></div>
          <div><label className="label" htmlFor="wp">WhatsApp</label><input id="wp" className="field" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Opsional" /></div>
        </div>
        <div>
          <span className="label">Jumlah orang</span>
          <div className="flex items-center gap-3">
            <button type="button" className="btn-soft !px-4" onClick={() => setPax((p) => Math.max(1, p - 1))}>−</button>
            <span className="min-w-8 text-center font-display text-2xl font-bold">{pax}</span>
            <button type="button" className="btn-soft !px-4" onClick={() => setPax((p) => Math.min(room?.capacity ?? 10, p + 1))}>+</button>
          </div>
        </div>
        {err && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
        <button className="btn-primary w-full" disabled={pending || !pkgId}>{pending ? 'Menyimpan…' : now ? 'Mulai sesi' : 'Simpan jadwal'}</button>
      </form>
    </Modal>
  )
}

function PayModal({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: () => Promise<void> }) {
  const [method, setMethod] = useState<PayMethod>('cash')
  const [discount, setDiscount] = useState('')
  const [received, setReceived] = useState('')
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  const disc = Math.max(0, Math.floor(Number(discount) || 0))
  const total = bookingTotal({ price: b.price, extra_price: b.extra_price, discount: Math.min(disc, b.price + b.extra_price) })
  const rec = Math.floor(Number(received) || 0)
  return (
    <Modal title="Pembayaran" onClose={onClose}>
      <p className="font-bold">{b.customer_name} · {b.package_name}</p>
      <p className="text-sm text-ink-700">{rupiah(b.price)}{b.extra_price > 0 ? ` + tambahan ${rupiah(b.extra_price)}` : ''}</p>
      <div className="mt-4">
        <span className="label">Metode</span>
        <div className="grid grid-cols-4 gap-2">
          {(Object.keys(PAY_LABEL) as PayMethod[]).map((m) => (
            <button type="button" key={m} onClick={() => setMethod(m)} aria-pressed={m === method} className={`rounded-xl border py-3 text-sm font-bold ${m === method ? 'border-grape bg-grape-100 text-grape-600' : 'border-ink-200'}`}>{PAY_LABEL[m]}</button>
          ))}
        </div>
      </div>
      <div className="mt-4">
        <label className="label" htmlFor="disc">Diskon (Rp)</label>
        <input id="disc" className="field" inputMode="numeric" value={discount} onChange={(e) => setDiscount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" />
      </div>
      <div className="mt-5 rounded-2xl bg-ink p-4 text-white">
        <p className="text-sm font-semibold text-white/70">Total bayar</p>
        <p className="font-display text-4xl font-bold">{rupiah(total)}</p>
      </div>
      {method === 'cash' && (
        <div className="mt-4">
          <label className="label" htmlFor="rec">Uang diterima (opsional)</label>
          <input id="rec" className="field" inputMode="numeric" value={received} onChange={(e) => setReceived(e.target.value.replace(/[^0-9]/g, ''))} />
          {rec >= total && rec > 0 && <p className="mt-2 font-display text-xl font-bold text-grape-600">Kembalian {rupiah(rec - total)}</p>}
        </div>
      )}
      {err && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
      <button className="btn-primary mt-5 w-full" disabled={pending} onClick={() => start(async () => {
        const r = await payBookingAction(b.id, method, disc)
        if (r.ok) await onDone()
        else setErr(r.error)
      })}>{pending ? 'Menyimpan…' : 'Tandai lunas'}</button>
    </Modal>
  )
}

function ExtendModal({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: () => Promise<void> }) {
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  const base = b.end_min - b.start_min - b.extra_mins
  const perMin = base > 0 ? (b.price + (b.promo_discount ?? 0)) / base : 0 // tambahan waktu memakai tarif normal
  return (
    <Modal title="Tambah waktu" onClose={onClose}>
      <p className="text-ink-700">Berakhir pukul <b>{minToHHMM(b.end_min)}</b>. Biaya tambahan mengikuti tarif paket.</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {[15, 30, 60, 120].map((m) => (
          <button key={m} disabled={pending} className="rounded-2xl border border-ink-200 p-4 text-left hover:bg-lemon-100 disabled:opacity-50" onClick={() => start(async () => {
            const r = await extendBookingAction(b.id, m)
            if (r.ok) await onDone()
            else setErr(r.error)
          })}>
            <span className="block font-display text-xl font-bold">+{m} menit</span>
            <span className="text-sm text-ink-700">≈ {rupiah(Math.round((perMin * m) / 500) * 500)}</span>
          </button>
        ))}
      </div>
      {err && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
    </Modal>
  )
}

function NotesModal({ b, onClose, onDone }: { b: Booking; onClose: () => void; onDone: () => Promise<void> }) {
  const [v, setV] = useState(b.notes)
  const [pending, start] = useTransition()
  return (
    <Modal title="Catatan" onClose={onClose}>
      <textarea className="field min-h-[110px]" value={v} onChange={(e) => setV(e.target.value)} maxLength={200} autoFocus />
      <button className="btn-primary mt-4 w-full" disabled={pending} onClick={() => start(async () => { await updateBookingNotesAction(b.id, v); await onDone() })}>Simpan</button>
    </Modal>
  )
}

export function WaModal({ b, brand, address, roomName, onClose }: { b: Booking; brand: string; address: string; roomName: string; onClose: () => void }) {
  const templates = useMemo(
    () => waTemplates(b, { brand, address, roomName, siteUrl: typeof window !== 'undefined' ? window.location.origin : '' }),
    [b, brand, address, roomName],
  )
  const [sel, setSel] = useState(templates[0].id)
  const [text, setText] = useState(templates[0].text)
  return (
    <Modal title="Kirim WhatsApp" onClose={onClose}>
      <p className="text-sm font-semibold text-ink-700">{b.customer_name} · {phoneDisplay(b.phone)}</p>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Pilih pesan">
        {templates.map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={t.id === sel}
            onClick={() => { setSel(t.id); setText(t.text) }}
            className={`rounded-full border px-3 py-1.5 text-sm font-bold ${t.id === sel ? 'border-grape bg-grape text-ink' : 'border-ink-200 hover:border-grape'}`}
          >
            {t.title}
          </button>
        ))}
      </div>
      <label className="label mt-4" htmlFor="wa-text">Isi pesan <span className="font-normal text-ink-500">(boleh diubah sebelum dikirim)</span></label>
      <textarea id="wa-text" className="field min-h-[200px]" value={text} onChange={(e) => setText(e.target.value)} />
      <a className="btn-primary mt-4 w-full" href={waLink(b.phone, text)} target="_blank" rel="noopener noreferrer">
        <IconChat size={18} /> Buka WhatsApp
      </a>
    </Modal>
  )
}
