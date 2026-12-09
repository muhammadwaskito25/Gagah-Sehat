'use client'

import { useEffect, useState, useTransition } from 'react'
import { deletePromoAction, listPackagesAdminAction, listPromosAdminAction, listRoomsAdminAction, savePromoAction, type AdminRoom } from '@/app/actions/admin'
import Modal from '@/components/ui/Modal'
import { rupiah } from '@/lib/format'
import { describeDiscount, describeWhen, PROMO_DAY_LABELS, PROMO_DAY_ORDER } from '@/lib/promo'
import type { Pkg, Promo } from '@/lib/types'

type Draft = Partial<Promo> & { name: string }

const BLANK: Draft = { name: '', description: '', discount_type: 'percent', discount_value: 10, max_discount: null, days: [], time_from: null, time_to: null, start_date: null, end_date: null, room_ids: [], package_ids: [], is_active: true }

export default function PromoManager() {
  const [promos, setPromos] = useState<Promo[] | null>(null)
  const [rooms, setRooms] = useState<AdminRoom[]>([])
  const [pkgs, setPkgs] = useState<Pkg[]>([])
  const [edit, setEdit] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  const load = async () => {
    const [a, b, c] = await Promise.all([listPromosAdminAction(), listRoomsAdminAction(), listPackagesAdminAction()])
    if (a.ok) setPromos(a.data); else setError(a.error)
    if (b.ok) setRooms(b.data)
    if (c.ok) setPkgs(c.data)
  }
  useEffect(() => { void load() }, [])

  const today = new Date().toISOString().slice(0, 10)
  const state = (p: Promo): { label: string; cls: string } => {
    if (!p.is_active) return { label: 'Nonaktif', cls: 'bg-ink-100' }
    if (p.end_date && p.end_date < today) return { label: 'Sudah berakhir', cls: 'bg-ink-100' }
    if (p.start_date && p.start_date > today) return { label: 'Belum mulai', cls: 'bg-lemon-100' }
    return { label: 'Aktif', cls: 'bg-mint-100' }
  }
  const toggle = (p: Promo) => start(async () => {
    const r = await savePromoAction({ ...p, is_active: !p.is_active })
    if (r.ok) await load(); else setError(r.error)
  })

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-bold tracking-tight">Promo</h1>
        <button className="btn-primary" onClick={() => setEdit({ ...BLANK })}>Promo baru</button>
      </div>
      <p className="mt-2 max-w-xl text-ink-700">Promo berlaku otomatis sesuai hari, jam mulai main, dan tanggal yang kamu atur. Kalau beberapa promo cocok, yang potongannya terbesar dipakai (tidak ditumpuk).</p>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

      <ul className="mt-6 space-y-3">
        {promos?.map((p) => {
          const st = state(p)
          return (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white p-4" data-testid="promo-row">
              <div className="min-w-0">
                <p className="font-bold">{p.name} <span className="font-semibold text-ink-500">· {describeDiscount(p)}</span></p>
                <p className="text-sm text-ink-700">{describeWhen(p)}</p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  <span className={`chip ${st.cls}`}>{st.label}</span>
                  <span className="chip bg-ink-100">{p.room_ids.length ? p.room_ids.map((id) => rooms.find((r) => r.id === id)?.name ?? '?').join(', ') : 'Semua ruangan'}</span>
                  {p.package_ids.length > 0 && <span className="chip bg-ink-100">{p.package_ids.map((id) => pkgs.find((x) => x.id === id)?.name ?? '?').join(', ')}</span>}
                </div>
              </div>
              <div className="flex gap-2">
                <button className="btn-ghost" disabled={pending} onClick={() => toggle(p)}>{p.is_active ? 'Matikan' : 'Aktifkan'}</button>
                <button className="btn-soft" onClick={() => setEdit(p)}>Ubah</button>
              </div>
            </li>
          )
        })}
        {promos?.length === 0 && <li className="rounded-2xl border border-dashed border-ink-300 p-6 text-ink-700">Belum ada promo. Buat satu, misalnya “Happy hour” diskon 20% Senin–Kamis jam 10:00–15:00.</li>}
      </ul>

      {edit && <PromoModal draft={edit} rooms={rooms} pkgs={pkgs} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); await load() }} />}
    </div>
  )
}

export function PromoModal({ draft, rooms, pkgs, onClose, onSaved }: { draft: Draft; rooms: AdminRoom[]; pkgs: Pkg[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [d, setD] = useState<Draft>(draft)
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  const days = d.days ?? []
  const roomIds = d.room_ids ?? []
  const pkgIds = d.package_ids ?? []
  const flip = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v])
  const pill = (on: boolean) => `btn border !px-3 !py-2 text-sm ${on ? 'border-grape bg-grape-100 text-grape-600' : 'border-ink-200'}`
  const shownPkgs = roomIds.length ? pkgs.filter((p) => !p.room_id || roomIds.includes(p.room_id)) : pkgs

  const submit = () => start(async () => {
    setErr('')
    const r = await savePromoAction(d)
    if (r.ok) await onSaved()
    else setErr(r.error)
  })
  const remove = () => start(async () => {
    if (!d.id) return
    if (!window.confirm(`Hapus promo "${d.name}"? Booking lama tetap menyimpan potongannya.`)) return
    const r = await deletePromoAction(d.id)
    if (r.ok) await onSaved(); else setErr(r.error)
  })

  return (
    <Modal title={d.id ? 'Ubah promo' : 'Promo baru'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div><label className="label" htmlFor="prn">Nama promo</label><input id="prn" className="field" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={40} placeholder="Happy hour" required /></div>

        <div>
          <span className="label">Potongan</span>
          <div className="flex gap-2">
            <button type="button" aria-pressed={d.discount_type === 'percent'} className={pill(d.discount_type === 'percent')} onClick={() => setD({ ...d, discount_type: 'percent', per_hour: false })}>Persen (%)</button>
            <button type="button" aria-pressed={d.discount_type === 'fixed'} className={pill(d.discount_type === 'fixed')} onClick={() => setD({ ...d, discount_type: 'fixed', max_discount: null })}>Rupiah</button>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="prv">{d.discount_type === 'percent' ? 'Diskon (%)' : 'Potongan (Rp)'}</label>
              <input id="prv" type="number" min={1} max={d.discount_type === 'percent' ? 100 : 1000000} className="field" value={d.discount_value ?? ''} onChange={(e) => setD({ ...d, discount_value: Number(e.target.value) })} required />
            </div>
            {d.discount_type === 'percent' && (
              <div>
                <label className="label" htmlFor="prm">Maks. potongan (Rp)</label>
                <input id="prm" type="number" min={1} step={1000} className="field" value={d.max_discount ?? ''} onChange={(e) => setD({ ...d, max_discount: e.target.value === '' ? null : Number(e.target.value) })} placeholder="Tanpa batas" />
              </div>
            )}
          </div>
          {d.discount_type === 'fixed' && (
            <div className="mt-3">
              <span className="label">Potongan dihitung</span>
              <div className="flex gap-2">
                <button type="button" aria-pressed={!d.per_hour} className={pill(!d.per_hour)} onClick={() => setD({ ...d, per_hour: false })}>Sekali per booking</button>
                <button type="button" aria-pressed={!!d.per_hour} className={pill(!!d.per_hour)} onClick={() => setD({ ...d, per_hour: true })}>Setiap jam</button>
              </div>
              <p className="mt-1.5 text-xs text-ink-500">
                {d.per_hour
                  ? `Contoh: ${rupiah(d.discount_value ?? 0)} × 3 jam = potong ${rupiah((d.discount_value ?? 0) * 3)}.`
                  : `Contoh: booking 1 jam atau 3 jam sama-sama dipotong ${rupiah(d.discount_value ?? 0)}.`}
              </p>
            </div>
          )}
        </div>

        <div>
          <span className="label">Hari berlaku <span className="font-normal text-ink-500">(kosong = setiap hari)</span></span>
          <div className="flex flex-wrap gap-1.5">
            {PROMO_DAY_ORDER.map((n) => (
              <button type="button" key={n} aria-pressed={days.includes(n)} className={pill(days.includes(n))} onClick={() => setD({ ...d, days: flip(days, n) })}>{PROMO_DAY_LABELS[n]}</button>
            ))}
          </div>
        </div>

        <div>
          <span className="label">Jam mulai main <span className="font-normal text-ink-500">(kosong = sepanjang hari)</span></span>
          <div className="grid grid-cols-2 gap-3">
            <input aria-label="Dari jam" type="time" className="field" value={d.time_from ?? ''} onChange={(e) => setD({ ...d, time_from: e.target.value || null })} />
            <input aria-label="Sampai jam" type="time" className="field" value={d.time_to ?? ''} onChange={(e) => setD({ ...d, time_to: e.target.value || null })} />
          </div>
          <p className="mt-1 text-xs text-ink-500">Yang dihitung jam mulai sesi. Contoh 10:00–15:00: booking mulai 14:30 dapat promo, mulai 15:00 tidak.</p>
        </div>

        <div>
          <span className="label">Periode <span className="font-normal text-ink-500">(kosong = tanpa batas)</span></span>
          <div className="grid grid-cols-2 gap-3">
            <input aria-label="Mulai tanggal" type="date" className="field" value={d.start_date ?? ''} onChange={(e) => setD({ ...d, start_date: e.target.value || null })} />
            <input aria-label="Sampai tanggal" type="date" className="field" value={d.end_date ?? ''} onChange={(e) => setD({ ...d, end_date: e.target.value || null })} />
          </div>
        </div>

        {rooms.length > 1 && (
          <div>
            <span className="label">Ruangan <span className="font-normal text-ink-500">(kosong = semua)</span></span>
            <div className="flex flex-wrap gap-1.5">
              {rooms.map((r) => <button type="button" key={r.id} aria-pressed={roomIds.includes(r.id)} className={pill(roomIds.includes(r.id))} onClick={() => setD({ ...d, room_ids: flip(roomIds, r.id) })}>{r.name}</button>)}
            </div>
          </div>
        )}

        {shownPkgs.length > 1 && (
          <div>
            <span className="label">Paket <span className="font-normal text-ink-500">(kosong = semua)</span></span>
            <div className="flex flex-wrap gap-1.5">
              {shownPkgs.map((p) => <button type="button" key={p.id} aria-pressed={pkgIds.includes(p.id)} className={pill(pkgIds.includes(p.id))} onClick={() => setD({ ...d, package_ids: flip(pkgIds, p.id) })}>{p.name}</button>)}
            </div>
          </div>
        )}

        <label className="flex items-center gap-2 text-sm font-bold"><input type="checkbox" checked={d.is_active !== false} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Promo aktif</label>

        {err && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
        <div className="flex items-center justify-between gap-3">
          {d.id ? <button type="button" className="btn-ghost text-danger" disabled={pending} onClick={remove}>Hapus</button> : <span />}
          <button className="btn-primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan promo'}</button>
        </div>
      </form>
    </Modal>
  )
}
