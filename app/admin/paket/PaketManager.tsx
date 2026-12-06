'use client'

import { useEffect, useState, useTransition } from 'react'
import { deletePackageAction, listPackagesAdminAction, listRoomsAdminAction, savePackageAction, saveRoomAction } from '@/app/actions/admin'
import Modal from '@/components/ui/Modal'
import { durationLabel, rupiah } from '@/lib/format'
import type { Pkg, Room } from '@/lib/types'

type PkgDraft = Partial<Pkg> & { name: string }

export default function PaketManager() {
  const [pkgs, setPkgs] = useState<Pkg[] | null>(null)
  const [rooms, setRooms] = useState<Room[] | null>(null)
  const [edit, setEdit] = useState<PkgDraft | null>(null)
  const [error, setError] = useState('')

  const load = async () => {
    const [a, b] = await Promise.all([listPackagesAdminAction(), listRoomsAdminAction()])
    if (a.ok) setPkgs(a.data); else setError(a.error)
    if (b.ok) setRooms(b.data); else setError(b.error)
  }
  useEffect(() => { void load() }, [])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-extrabold tracking-tight">Paket & ruangan</h1>
        <button className="btn-primary" onClick={() => setEdit({ name: '', duration_mins: 60, price: 0, description: '', is_active: true, online_bookable: true })}>Paket baru</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}

      <h2 className="mt-8 font-display text-2xl font-extrabold">Paket sewa</h2>
      <ul className="mt-3 space-y-3">
        {pkgs?.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-ink-200 bg-white p-4">
            <div>
              <p className="font-bold">{p.name} <span className="font-semibold text-ink-500">· {durationLabel(p.duration_mins)}</span></p>
              <p className="text-sm text-ink-700">{rupiah(p.price)}{p.description ? ` · ${p.description}` : ''}</p>
              <div className="mt-1 flex gap-1.5">
                {!p.is_active && <span className="chip bg-ink-100">Nonaktif</span>}
                {p.is_active && !p.online_bookable && <span className="chip bg-lemon-100">Hanya kasir</span>}
                {p.is_active && p.online_bookable && <span className="chip bg-mint-100">Tampil di booking online</span>}
              </div>
            </div>
            <button className="btn-soft" onClick={() => setEdit(p)}>Ubah</button>
          </li>
        ))}
        {pkgs?.length === 0 && <li className="rounded-2xl border-2 border-dashed border-ink-300 p-6 text-ink-700">Belum ada paket. Buat satu agar pelanggan bisa booking.</li>}
      </ul>

      <h2 className="mt-10 font-display text-2xl font-extrabold">Ruangan</h2>
      <div className="mt-3 space-y-3">{rooms?.map((r) => <RoomCard key={r.id} room={r} onSaved={load} />)}</div>

      {edit && <PkgModal draft={edit} onClose={() => setEdit(null)} onSaved={async () => { setEdit(null); await load() }} />}
    </div>
  )
}

function PkgModal({ draft, onClose, onSaved }: { draft: PkgDraft; onClose: () => void; onSaved: () => Promise<void> }) {
  const [d, setD] = useState(draft)
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  return (
    <Modal title={d.id ? 'Ubah paket' : 'Paket baru'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await savePackageAction(d); if (r.ok) await onSaved(); else setErr(r.error) }) }}>
        <div><label className="label" htmlFor="pn">Nama</label><input id="pn" className="field" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={40} required /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label" htmlFor="pd">Durasi (menit)</label><input id="pd" type="number" min={15} step={15} className="field" value={d.duration_mins ?? 60} onChange={(e) => setD({ ...d, duration_mins: Number(e.target.value) })} required /></div>
          <div><label className="label" htmlFor="pp">Harga (Rp)</label><input id="pp" type="number" min={0} step={1000} className="field" value={d.price ?? 0} onChange={(e) => setD({ ...d, price: Number(e.target.value) })} required /></div>
        </div>
        <div><label className="label" htmlFor="pk">Keterangan</label><input id="pk" className="field" value={d.description ?? ''} onChange={(e) => setD({ ...d, description: e.target.value })} maxLength={80} /></div>
        <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={d.is_active ?? true} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Aktif</label>
        <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={d.online_bookable ?? true} onChange={(e) => setD({ ...d, online_bookable: e.target.checked })} /> Bisa dipesan online</label>
        {err && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
        <div className="flex gap-2">
          <button className="btn-primary flex-1" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</button>
          {d.id && <button type="button" className="btn-danger" disabled={pending} onClick={() => { if (window.confirm('Hapus paket ini? Booking lama tetap tersimpan.')) start(async () => { const r = await deletePackageAction(d.id!); if (r.ok) await onSaved(); else setErr(r.error) }) }}>Hapus</button>}
        </div>
      </form>
    </Modal>
  )
}

function RoomCard({ room, onSaved }: { room: Room; onSaved: () => Promise<void> }) {
  const [r, setR] = useState(room)
  const [feat, setFeat] = useState(room.features.join('\n'))
  const [msg, setMsg] = useState('')
  const [pending, start] = useTransition()
  return (
    <form className="rounded-chunk border-2 border-ink bg-white p-5" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const res = await saveRoomAction({ ...r, features: feat.split('\n').map((s) => s.trim()).filter(Boolean) })
        setMsg(res.ok ? 'Tersimpan' : res.error)
        if (res.ok) await onSaved()
      })
    }}>
      <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
        <div><label className="label" htmlFor={`rn${r.id}`}>Nama ruangan</label><input id={`rn${r.id}`} className="field" value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} maxLength={40} required /></div>
        <div><label className="label" htmlFor={`rc${r.id}`}>Kapasitas</label><input id={`rc${r.id}`} type="number" min={1} className="field" value={r.capacity} onChange={(e) => setR({ ...r, capacity: Number(e.target.value) })} required /></div>
      </div>
      <div className="mt-4"><label className="label" htmlFor={`rd${r.id}`}>Deskripsi singkat</label><input id={`rd${r.id}`} className="field" value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} maxLength={160} /></div>
      <div className="mt-4"><label className="label" htmlFor={`rf${r.id}`}>Fasilitas (satu per baris)</label><textarea id={`rf${r.id}`} className="field min-h-[110px]" value={feat} onChange={(e) => setFeat(e.target.value)} /></div>
      <label className="mt-4 flex items-center gap-3 font-semibold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={r.is_active} onChange={(e) => setR({ ...r, is_active: e.target.checked })} /> Aktif (bisa dibooking)</label>
      <div className="mt-4 flex items-center gap-3"><button className="btn-primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan ruangan'}</button>{msg && <span className="text-sm font-bold" role="status">{msg}</span>}</div>
    </form>
  )
}
