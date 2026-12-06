'use client'

import { useEffect, useState, useTransition } from 'react'
import { listStaffAction, saveStaffAction } from '@/app/actions/admin'
import Modal from '@/components/ui/Modal'
import type { PublicStaff, Role } from '@/lib/types'

interface Draft { id?: string; username: string; name: string; role: Role; password: string; is_active: boolean }
const ROLE: Record<Role, string> = { admin: 'Admin', cashier: 'Kasir' }

export default function StafManager() {
  const [list, setList] = useState<PublicStaff[] | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [error, setError] = useState('')
  const load = async () => {
    const r = await listStaffAction()
    if (r.ok) setList(r.data); else setError(r.error)
  }
  useEffect(() => { void load() }, [])
  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-display text-4xl font-bold tracking-tight">Staf</h1>
        <button className="btn-primary" onClick={() => setDraft({ username: '', name: '', role: 'cashier', password: '', is_active: true })}>Tambah staf</button>
      </div>
      {error && <p role="alert" className="mt-4 rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}
      <ul className="mt-6 space-y-3">
        {list?.map((s) => (
          <li key={s.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-200 bg-white p-4">
            <div>
              <p className="font-bold">{s.name} <span className="font-mono text-sm font-semibold text-ink-500">@{s.username}</span></p>
              <div className="mt-1 flex gap-1.5"><span className={`chip ${s.role === 'admin' ? 'bg-grape-100 text-grape-600' : 'bg-lemon-100'}`}>{ROLE[s.role]}</span>{!s.is_active && <span className="chip bg-ink-100">Nonaktif</span>}</div>
            </div>
            <button className="btn-soft" onClick={() => setDraft({ id: s.id, username: s.username, name: s.name, role: s.role, password: '', is_active: s.is_active })}>Ubah</button>
          </li>
        ))}
      </ul>
      {draft && <StafModal d={draft} onClose={() => setDraft(null)} onSaved={async () => { setDraft(null); await load() }} />}
    </div>
  )
}

function StafModal({ d: init, onClose, onSaved }: { d: Draft; onClose: () => void; onSaved: () => Promise<void> }) {
  const [d, setD] = useState(init)
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()
  return (
    <Modal title={d.id ? 'Ubah staf' : 'Staf baru'} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await saveStaffAction({ id: d.id, username: d.username, name: d.name, role: d.role, password: d.password || undefined, is_active: d.is_active })
          if (r.ok) await onSaved(); else setErr(r.error)
        })
      }}>
        <div><label className="label" htmlFor="sn">Nama</label><input id="sn" className="field" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={40} required /></div>
        <div><label className="label" htmlFor="su">Username</label><input id="su" className="field" value={d.username} onChange={(e) => setD({ ...d, username: e.target.value.toLowerCase() })} disabled={!!d.id} autoCapitalize="none" placeholder="contoh: riska" required /><p className="mt-1 text-xs text-ink-500">Huruf kecil, angka, titik, strip, atau @.</p></div>
        <div>
          <label className="label" htmlFor="sr">Peran</label>
          <select id="sr" className="field" value={d.role} onChange={(e) => setD({ ...d, role: e.target.value as Role })}>
            <option value="cashier">Kasir (jadwal, walk-in, pembayaran)</option>
            <option value="admin">Admin (semua akses)</option>
          </select>
        </div>
        <div><label className="label" htmlFor="sp">{d.id ? 'Password baru (kosongkan jika tidak diganti)' : 'Password'}</label><input id="sp" type="password" className="field" value={d.password} onChange={(e) => setD({ ...d, password: e.target.value })} autoComplete="new-password" minLength={6} required={!d.id} />{!d.id && <p className="mt-1 text-xs text-ink-500">Minimal 6 karakter. Huruf dan angka saja sudah cukup.</p>}</div>
        {d.id && <label className="flex items-center gap-3 font-semibold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={d.is_active} onChange={(e) => setD({ ...d, is_active: e.target.checked })} /> Akun aktif</label>}
        {err && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
        <button className="btn-primary w-full" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan'}</button>
      </form>
    </Modal>
  )
}
