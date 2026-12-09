'use client'

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { createBookingAction, getFitsAction, getSlotsAction, type BookingSummary } from '@/app/actions/public'
import DurationPicker, { type DurationChip } from './DurationPicker'
import { IconArrow, IconCalendar, IconCheck, IconChat, IconClock, IconMinus, IconPlus, IconUsers, featureIcon } from '@/components/icons'
import { dateLong, durationLabel, relativeDayLabel, rupiah, timeRange, waLink } from '@/lib/format'
import { packagesForRoom } from '@/lib/rooms'
import type { PublicRoom } from '@/lib/server/booking'
import { addDays, dowOf, isClosedDay, DAY_NAMES, minToHHMM, type Slot } from '@/lib/slots'
import { maxMinsOf, quoteDuration, stepOf, type DurationQuote } from '@/lib/duration'
import { describeWhen, priceWithPromoParts } from '@/lib/promo'
import type { Pkg, Promo, Room, Settings } from '@/lib/types'

export interface InitialPick {
  roomId: string
  packageId: string
  date: string
  startMin: number
}

interface Props {
  settings: Settings
  rooms: PublicRoom[]
  /** Semua paket online. Yang tampil mengikuti ruangan terpilih. */
  packages: Pkg[]
  /** Promo yang sedang aktif (harga akhir tetap dihitung ulang server). */
  promos?: Promo[]
  today: string
  /** Jam yang sudah dipilih dari beranda (langsung ke langkah data). */
  initial?: InitialPick | null
  /** Ruangan yang sudah dipilih dari beranda. */
  initialRoomId?: string
}

const STEPS = ['Pilihan', 'Waktu', 'Data kamu'] as const

export default function BookingFlow({ settings, rooms, packages: allPackages, promos = [], today, initial = null, initialRoomId }: Props) {
  const [step, setStep] = useState<1 | 2 | 3>(initial ? 3 : 1)
  const [roomId, setRoomId] = useState<string>(initial?.roomId ?? initialRoomId ?? rooms[0].id)
  // Durasi pilihan (menit). 0 = belum diubah, pakai kelipatan terkecil ruangan.
  const [minsRaw, setMinsRaw] = useState<number>(() => (initial ? allPackages.find((p) => p.id === initial.packageId)?.duration_mins ?? 0 : 0))
  const [date, setDate] = useState<string>(initial?.date ?? today)
  const [startMin, setStartMin] = useState<number | null>(initial?.startMin ?? null)
  const [slots, setSlots] = useState<Slot[] | null>(null)
  const [slotError, setSlotError] = useState('')
  const [fits, setFits] = useState<Record<string, boolean> | null>(null) // durasi (menit) mana yang muat di jam terpilih
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [pax, setPax] = useState(2)
  const [notes, setNotes] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [error, setError] = useState('')
  const [done, setDone] = useState<BookingSummary | null>(null)
  const [pending, startTransition] = useTransition()
  const sectionRef = useRef<HTMLElement>(null)

  const room = rooms.find((r) => r.id === roomId) ?? rooms[0]
  const packages = useMemo(() => packagesForRoom(allPackages, room.id), [allPackages, room.id])
  const unit = stepOf(packages)
  const maxMins = maxMinsOf(packages)
  const mins = Math.min(maxMins, Math.max(unit, Math.round((minsRaw || unit) / unit) * unit))
  // Harga bergantung jam mulai (paket berjam seperti Happy Hour). Sebelum jam dipilih, memakai paket biasa.
  const quote = useMemo(() => quoteDuration(packages, mins, startMin), [packages, mins, startMin])
  const baseQuote = useMemo(() => quoteDuration(packages, mins), [packages, mins])
  const pkg = quote?.anchor ?? null
  const maxPax = Math.min(settings.max_pax, room.capacity)
  /** Harga durasi terpilih pada jam mulai tertentu (promo bergantung hari dan jam mulai). */
  const priceOf = useCallback(
    (q: DurationQuote, sm: number | null) => (sm === null ? { price: q.price, original: q.price, discount: 0, promo: null as Promo | null } : priceWithPromoParts(promos, { roomId: room.id, date, startMin: sm }, q.parts, q.price)),
    [promos, room.id, date],
  )
  const chips = useMemo<DurationChip[]>(() => {
    const set = new Set<number>()
    for (let i = 1; i <= 5; i++) if (unit * i <= maxMins) set.add(unit * i)
    for (const p of packages) if (p.duration_mins % unit === 0 && p.duration_mins <= maxMins) set.add(p.duration_mins)
    return [...set].sort((x, y) => x - y).map((m) => {
      const q = quoteDuration(packages, m, startMin)
      return { mins: m, hint: q && q.saving > 0 ? `hemat ${q.saving >= 1000 ? `${Math.round(q.saving / 1000)}rb` : q.saving}` : undefined }
    })
  }, [packages, unit, maxMins, startMin])
  const roomPromos = useMemo(() => promos.filter((x) => (x.room_ids.length === 0 || x.room_ids.includes(room.id))), [promos, room.id])
  const dates = useMemo(() => {
    const n = Math.min(settings.max_advance_days, 30)
    return Array.from({ length: n + 1 }, (_, i) => addDays(today, i))
  }, [settings.max_advance_days, today])

  const loadSlots = useCallback(async (d: string, pid: string, m: number) => {
    setSlots(null)
    setSlotError('')
    const r = await getSlotsAction(d, pid, room.id, m)
    if (r.ok) setSlots(r.data.slots)
    else {
      setSlots([])
      setSlotError(r.error)
    }
  }, [room.id])

  useEffect(() => {
    if (step >= 2 && packages[0]) void loadSlots(date, packages[0].id, mins)
  }, [step, packages, mins, date, loadSlots])

  // Langkah 3: cek durasi mana saja yang masih muat di jam yang dipilih, supaya durasi bisa ditambah di sini.
  useEffect(() => {
    if (step !== 3 || startMin === null) return
    let alive = true
    setFits(null)
    const all: number[] = []
    for (let m = unit; m <= maxMins; m += unit) all.push(m)
    void getFitsAction(date, room.id, startMin, all).then((r) => {
      if (alive && r.ok) setFits(r.data)
    })
    return () => {
      alive = false
    }
  }, [step, date, startMin, unit, maxMins, room.id])

  const chosenSlot = slots?.find((s) => s.start_min === startMin && s.available) ?? null
  const endMin = chosenSlot?.end_min ?? (startMin !== null && pkg ? startMin + mins : null)

  const submit = () => {
    setError('')
    if (!pkg || startMin === null) return
    startTransition(async () => {
      const r = await createBookingAction({ roomId: room.id, packageId: pkg.id, durationMins: mins, date, startMin, name, phone, pax, notes, website })
      if (r.ok) {
        setDone(r.data)
        sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      } else {
        setError(r.error)
        void loadSlots(date, pkg.id, mins) // jam mungkin baru saja diambil
      }
    })
  }

  const reset = () => {
    setDone(null)
    setStep(1)
    setMinsRaw(0)
    setStartMin(null)
    setSlots(null)
    setNotes('')
    setError('')
  }

  const canNext2 = !!pkg
  const canNext3 = !!pkg && startMin !== null && !!chosenSlot

  return (
    <section id="pesan" ref={sectionRef} className="scroll-mt-6">
      <div className="mx-auto max-w-6xl px-5">
        <div className="mb-8 max-w-2xl">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">Pesan ruangannya</h1>
          <p className="mt-3 text-lg text-ink-700">Tiga langkah singkat. Tidak perlu bayar sekarang, cukup bayar di kasir saat datang.</p>
        </div>

        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-w-0 rounded-chunk border border-ink-200 bg-white p-5 shadow-sticker sm:p-8">
            {done ? (
              <Success data={done} settings={settings} onAgain={reset} />
            ) : (
              <>
                <ol className="mb-8 flex" aria-label="Langkah booking">
                  {STEPS.map((label, i) => {
                    const n = (i + 1) as 1 | 2 | 3
                    const active = step === n
                    const complete = step > n
                    return (
                      <li key={label} className="relative flex-1">
                        {i < STEPS.length - 1 && <span aria-hidden="true" className={`absolute left-1/2 top-4 h-0.5 w-full ${complete ? 'bg-grape' : 'bg-ink-200'}`} />}
                        <button
                          type="button"
                          disabled={n > step && !(n === 2 && canNext2) && !(n === 3 && canNext3)}
                          onClick={() => setStep(n)}
                          aria-current={active ? 'step' : undefined}
                          className="relative flex w-full flex-col items-center gap-2 disabled:opacity-60"
                        >
                          <span
                            className={`grid h-8 w-8 place-items-center rounded-full border-2 text-sm font-bold transition ${
                              active ? 'border-grape bg-grape text-ink ring-4 ring-grape/20' : complete ? 'border-grape bg-grape text-ink' : 'border-ink-200 bg-white text-ink-500'
                            }`}
                          >
                            {complete ? <IconCheck size={14} strokeWidth={3} /> : n}
                          </span>
                          <span className={`text-xs font-bold ${active ? 'text-grape-600' : complete ? 'text-ink' : 'text-ink-500'}`}>{label}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>

                {step === 1 && (
                  <div>
                    <h3 className="font-display text-2xl font-bold">Pilih ruangan</h3>
                    <ul className="mt-5 space-y-3" role="radiogroup" aria-label="Ruangan">
                      {rooms.map((r) => {
                        const sel = r.id === room.id
                        return (
                          <li key={r.id}>
                            <button
                              type="button"
                              role="radio"
                              aria-checked={sel}
                              onClick={() => {
                                setRoomId(r.id)
                                setStartMin(null)
                                if (r.id !== roomId) setMinsRaw(0)
                              }}
                              className={`flex w-full flex-col overflow-hidden rounded-2xl border text-left transition sm:flex-row ${sel ? 'border-grape bg-grape-50' : 'border-ink-200 bg-white hover:border-grape'}`}
                            >
                              {r.photos[0] ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={r.photos[0]} alt={r.name} className="aspect-[16/9] w-full object-cover sm:aspect-auto sm:w-48" />
                              ) : (
                                <span aria-hidden="true" className="block aspect-[16/9] w-full bg-gradient-to-br from-grape-600 via-grape to-ink sm:aspect-auto sm:w-48" />
                              )}
                              <span className="relative block min-w-0 flex-1 p-4 pr-12">
                                <span className="block font-display text-xl font-bold">{r.name}</span>
                                {r.description && <span className="mt-1 block text-sm text-ink-700">{r.description}</span>}
                                <span className="mt-3 flex flex-wrap gap-1.5">
                                  {r.features.map((f) => {
                                    const Icon = featureIcon(f)
                                    return (
                                      <span key={f} className="flex items-center gap-1.5 rounded-full border border-ink-200 bg-white px-2.5 py-1 text-xs font-bold">
                                        <Icon size={14} className="text-grape-600" /> {f}
                                      </span>
                                    )
                                  })}
                                </span>
                                <span className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-bold text-ink-500">
                                  <span className="flex items-center gap-1.5"><IconUsers size={14} /> Muat sampai {r.capacity} orang</span>
                                  <span>Mulai {rupiah(r.from_price)}</span>
                                </span>
                                {sel && (
                                  <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-grape text-ink" aria-hidden="true">
                                    <IconCheck size={14} strokeWidth={3} />
                                  </span>
                                )}
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>

                    <h3 className="mt-10 font-display text-2xl font-bold">Mau main berapa lama?</h3>
                    {roomPromos.length > 0 && (
                      <ul className="mt-4 space-y-2" aria-label="Promo">
                        {roomPromos.map((x) => (
                          <li key={x.id} className="flex items-center gap-3 rounded-xl bg-ink px-3.5 py-2.5 text-white" data-testid="promo-chip">
                            <span className="grid w-[76px] shrink-0 place-items-center rounded-lg bg-grape px-2 py-1.5 font-display text-lg font-bold leading-none text-ink">{x.discount_type === 'percent' ? `${x.discount_value}%` : `−${x.discount_value / 1000}rb`}</span>
                            <span className="min-w-0 text-sm">
                              <span className="block font-bold">{x.name}</span>
                              <span className="block text-xs text-white/70">{describeWhen(x)}</span>
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                    {packages.length > 0 && (
                      <div className="mt-5">
                        <DurationPicker
                          step={unit}
                          max={maxMins}
                          mins={mins}
                          onChange={(m) => {
                            setMinsRaw(m)
                            setStartMin(null)
                          }}
                          quote={quote}
                          chips={chips}
                        />
                        <p className="mt-2 text-sm text-ink-500">Pilih berapa jam. Harga mengikuti paket yang paling hemat, promo dihitung setelah kamu pilih jam mulai.</p>
                      </div>
                    )}
                    {packages.length === 0 && <p className="mt-4 rounded-xl bg-ink-100 p-4 text-sm font-semibold">Paket belum tersedia untuk dibooking online. Hubungi kami lewat WhatsApp.</p>}
                    <div className="mt-8 flex justify-end">
                      <button type="button" className="btn-primary" disabled={!canNext2} onClick={() => setStep(2)}>
                        Pilih waktu <IconArrow size={18} />
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && pkg && (
                  <div>
                    <h3 className="font-display text-2xl font-bold">Kapan kamu mau datang?</h3>
                    <div className="-mx-5 mt-5 overflow-x-auto px-5 pb-2 sm:mx-0 sm:px-0" role="radiogroup" aria-label="Tanggal">
                      <div className="flex gap-2">
                        {dates.map((d) => {
                          const closed = isClosedDay(settings, d)
                          const sel = d === date
                          const [, mo, dd] = d.split('-').map(Number)
                          return (
                            <button
                              key={d}
                              type="button"
                              role="radio"
                              aria-checked={sel}
                              disabled={closed}
                              onClick={() => {
                                setDate(d)
                                setStartMin(null)
                              }}
                              className={`flex w-[68px] shrink-0 flex-col items-center rounded-2xl border py-2.5 transition ${
                                sel ? 'border-grape bg-grape text-ink shadow-sticker-sm' : closed ? 'border-dashed border-ink-200 text-ink-300' : 'border-ink-200 hover:border-grape'
                              }`}
                            >
                              <span className={`text-[11px] font-bold ${sel ? 'text-white/80' : 'text-ink-500'}`}>{d === today ? 'Hari ini' : DAY_NAMES[dowOf(d)].slice(0, 3)}</span>
                              <span className="font-display text-2xl font-bold leading-none">{dd}</span>
                              <span className={`text-[11px] ${sel ? 'text-white/80' : 'text-ink-500'}`}>{closed ? 'Tutup' : ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][mo - 1]}</span>
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <p className="mb-3 mt-6 text-sm font-bold text-ink-700">
                      Jam mulai untuk {durationLabel(mins)} · {relativeDayLabel(date, today)}
                    </p>
                    {slots === null ? (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-busy="true">
                        {Array.from({ length: 8 }).map((_, i) => (
                          <div key={i} className="h-[62px] animate-pulse rounded-xl bg-ink-100" />
                        ))}
                      </div>
                    ) : slots.length === 0 ? (
                      <p className="rounded-xl bg-ink-100 p-4 text-sm font-semibold text-ink-700">{slotError || 'Tidak ada jam pada hari ini (tutup atau di luar batas booking). Coba tanggal lain.'}</p>
                    ) : (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Jam mulai">
                        {slots.map((s) => {
                          const sel = s.start_min === startMin
                          const sq = s.available ? quoteDuration(packages, mins, s.start_min) : null
                          const sp = sq ? priceOf(sq, s.start_min) : null
                          const cheaper = !!(sq && baseQuote && sq.price < baseQuote.price)
                          return (
                            <button
                              key={s.start_min}
                              type="button"
                              role="radio"
                              aria-checked={sel}
                              disabled={!s.available}
                              onClick={() => setStartMin(s.start_min)}
                              className={`rounded-xl border px-2 py-2.5 text-center transition ${
                                sel ? 'border-grape bg-grape text-ink shadow-sticker-sm' : s.available ? 'border-ink-200 hover:border-grape hover:bg-grape-50' : 'border-transparent bg-ink-100 text-ink-300 line-through'
                              }`}
                            >
                              <div className="font-display text-lg font-bold leading-tight">{s.label}</div>
                              <div className={`text-[11px] ${sel ? 'text-white/80' : ''}`}>s/d {minToHHMM(s.end_min)}</div>
                              {sp && (sp.promo || cheaper) && (
                                <div className={`mt-0.5 text-[11px] font-bold ${sel ? 'text-white' : 'text-grape-600'}`} data-testid="slot-promo">{sp.promo ? 'Promo ' : ''}{rupiah(sp.price)}</div>
                              )}
                            </button>
                          )
                        })}
                      </div>
                    )}
                    <div className="mt-8 flex items-center justify-between">
                      <button type="button" className="btn-ghost" onClick={() => setStep(1)}>Kembali</button>
                      <button type="button" className="btn-primary" disabled={!canNext3} onClick={() => setStep(3)}>
                        Isi data <IconArrow size={18} />
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && pkg && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault()
                      submit()
                    }}
                  >
                    <h3 className="font-display text-2xl font-bold">Terakhir, data kamu</h3>

                    <div className="mt-5">
                      <span className="label">Durasi</span>
                      <DurationPicker
                        step={unit}
                        max={maxMins}
                        mins={mins}
                        onChange={(m) => {
                          setMinsRaw(m)
                          setError('')
                        }}
                        quote={quote}
                        promo={(() => {
                          const pr = quote ? priceOf(quote, startMin) : null
                          return pr && pr.promo ? { price: pr.price, name: pr.promo.name } : null
                        })()}
                        chips={chips}
                        fits={fits}
                      />
                      {startMin !== null && endMin !== null && (
                        <p className="mt-2 text-sm text-ink-700">
                          Main {timeRange(startMin, endMin)}. Mau lebih lama? Tekan + di atas. Tombol yang mati berarti jamnya bentrok dengan booking lain.
                        </p>
                      )}
                    </div>
                    <div className="mt-5 grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="label" htmlFor="nama">Nama</label>
                        <input id="nama" className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama kamu" autoComplete="name" maxLength={60} required />
                      </div>
                      <div>
                        <label className="label" htmlFor="wa">Nomor WhatsApp</label>
                        <input id="wa" className="field" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08123456789" inputMode="tel" autoComplete="tel" required />
                      </div>
                      <div>
                        <span className="label">Jumlah orang</span>
                        <div className="flex items-center gap-3">
                          <button type="button" className="btn-soft !p-3" onClick={() => setPax((p) => Math.max(1, p - 1))} aria-label="Kurangi"><IconMinus size={18} /></button>
                          <span className="min-w-8 text-center font-display text-2xl font-bold" aria-live="polite">{pax}</span>
                          <button type="button" className="btn-soft !p-3" onClick={() => setPax((p) => Math.min(maxPax, p + 1))} aria-label="Tambah"><IconPlus size={18} /></button>
                          <span className="text-xs text-ink-500">maks. {maxPax}</span>
                        </div>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="label" htmlFor="cat">Catatan <span className="font-normal text-ink-500">(boleh dikosongkan)</span></label>
                        <textarea id="cat" className="field min-h-[84px]" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={200} placeholder="Misalnya: ulang tahun, mau dekor sederhana" />
                      </div>
                      <input tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
                    </div>

                    {error && <p role="alert" className="mt-5 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

                    <div className="mt-8 flex items-center justify-between">
                      <button type="button" className="btn-ghost" onClick={() => setStep(2)}>Kembali</button>
                      <button type="submit" className="btn-primary" disabled={pending || !name.trim() || !phone.trim()}>
                        {pending ? 'Memproses…' : 'Konfirmasi booking'} <IconCheck size={18} />
                      </button>
                    </div>
                    <p className="mt-4 text-sm text-ink-500">Bayar di tempat. Booking bisa dibatalkan sampai {settings.cancel_before_mins >= 60 ? `${settings.cancel_before_mins / 60} jam` : `${settings.cancel_before_mins} menit`} sebelum mulai.</p>
                  </form>
                )}
              </>
            )}
          </div>

          <Summary room={room} quote={quote} pricing={quote ? priceOf(quote, startMin) : null} date={date} startMin={startMin} endMin={endMin} today={today} pax={pax} step={step} done={!!done} />
        </div>
      </div>
    </section>
  )
}

function Summary({ room, quote, pricing, date, startMin, endMin, today, pax, step, done }: { room: Room; quote: DurationQuote | null; pricing: { price: number; original: number; discount: number; promo: Promo | null } | null; date: string; startMin: number | null; endMin: number | null; today: string; pax: number; step: number; done: boolean }) {
  const rows: { icon: React.ReactNode; label: string; value: string | null }[] = [
    { icon: <IconClock size={16} />, label: 'Durasi', value: quote ? durationLabel(quote.mins) : null },
    { icon: <IconCalendar size={16} />, label: 'Tanggal', value: quote && step >= 2 ? dateLong(date) : null },
    { icon: <IconClock size={16} />, label: 'Jam', value: startMin !== null && endMin !== null ? timeRange(startMin, endMin) : null },
    { icon: <IconUsers size={16} />, label: 'Orang', value: step >= 3 ? `${pax} orang` : null },
  ]
  return (
    <aside className="lg:sticky lg:top-6" aria-label="Ringkasan booking" style={{ filter: 'drop-shadow(0 14px 22px rgba(10,10,10,.12))' }}>
      <div className="ticket overflow-hidden border border-grape/25 bg-grape-50">
        <div className="p-6">
          <p className="font-display text-lg font-bold">{done ? 'Tiketmu sudah jadi' : 'Tiket kamu'}</p>
          <p className="text-sm font-semibold text-ink-700">{room.name}</p>
        </div>
        <div className="dash-h mx-6 h-[2px]" />
        <dl className="space-y-3.5 p-6">
          {rows.map((r) => (
            <div key={r.label} className="flex items-start gap-3">
              <span className="mt-0.5 text-ink-700">{r.icon}</span>
              <div>
                <dt className="text-xs font-bold text-ink-700">{r.label}</dt>
                <dd className={`font-bold ${r.value ? '' : 'text-ink/40'}`}>{r.value ?? 'Belum dipilih'}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="dash-h mx-6 h-[2px]" />
        <div className="flex items-end justify-between p-6">
          <span className="text-sm font-bold text-ink-700">Bayar di tempat</span>
          <span className="text-right">
            {pricing && pricing.promo && (
              <span className="block text-sm font-bold text-ink-500" data-testid="summary-promo">
                <span className="line-through">{rupiah(pricing.original)}</span> · {pricing.promo.name}
              </span>
            )}
            <span className="font-display text-3xl font-bold">{quote ? rupiah(pricing ? pricing.price : quote.price) : 'Rp0'}</span>
          </span>
        </div>
      </div>
      <span className="sr-only">{relativeDayLabel(date, today)}</span>
    </aside>
  )
}

function Success({ data, settings, onAgain }: { data: BookingSummary; settings: Settings; onAgain: () => void }) {
  const msg = `Halo ${settings.brand_name}, saya sudah booking. Kode ${data.code}, ${dateLong(data.date)} jam ${timeRange(data.start_min, data.end_min)} (${data.room_name}, ${data.package_name}), atas nama ${data.customer_name}.`
  return (
    <div className="pop text-center sm:text-left">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border border-ink-200 bg-mint-100 text-ink shadow-sticker-sm sm:mx-0">
        <IconCheck size={28} strokeWidth={3} />
      </div>
      <h3 className="mt-5 font-display text-3xl font-bold tracking-tight sm:text-4xl">Booking berhasil!</h3>
      <p className="mt-2 text-ink-700">Tunjukkan kode ini ke kasir saat datang. Screenshot saja biar aman.</p>
      <div className="mt-6 inline-block rounded-2xl border border-dashed border-ink-200 px-6 py-4">
        <p className="text-xs font-bold text-ink-500">Kode booking</p>
        <p className="font-display text-5xl font-bold tracking-[0.12em]" data-testid="booking-code">{data.code}</p>
      </div>
      <p className="mt-5 font-bold">{dateLong(data.date)} · {timeRange(data.start_min, data.end_min)}</p>
      <p className="text-ink-700">{data.room_name} · {data.package_name} · {data.pax} orang · {rupiah(data.price)}, bayar di tempat</p>
      {data.promo_name && data.promo_discount ? <p className="mt-1 text-sm font-bold text-grape-600" data-testid="success-promo">Promo {data.promo_name}: hemat {rupiah(data.promo_discount)}</p> : null}
      <div className="mt-7 flex flex-wrap justify-center gap-3 sm:justify-start">
        {settings.whatsapp && (
          <a className="btn-primary" href={waLink(settings.whatsapp, msg)} target="_blank" rel="noopener noreferrer">
            <IconChat size={18} /> Kabari lewat WhatsApp
          </a>
        )}
        <button type="button" className="btn-soft" onClick={onAgain}>Booking lagi</button>
      </div>
      <p className="mt-5 text-sm text-ink-500">Mau batal atau cek jadwal? Buka halaman “Cek booking” dengan nomor WhatsApp yang tadi dipakai.</p>
    </div>
  )
}
