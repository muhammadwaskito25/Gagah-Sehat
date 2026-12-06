'use client'

import { useEffect, useState, useTransition } from 'react'
import { getSettingsAdminAction, saveSettingsAction } from '@/app/actions/admin'
import { DAY_NAMES } from '@/lib/slots'
import type { Settings } from '@/lib/types'

const num = (v: string) => (v === '' ? 0 : Number(v))

export default function SettingsForm() {
  const [s, setS] = useState<Settings | null>(null)
  const [closed, setClosed] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const [pending, start] = useTransition()

  useEffect(() => {
    void getSettingsAdminAction().then((r) => {
      if (r.ok) { setS(r.data); setClosed(r.data.closed_dates.join('\n')) } else setErr(r.error)
    })
  }, [])

  if (!s) return <p className="text-ink-500">{err || 'Memuat…'}</p>
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS({ ...s, [k]: v })
  const order = [1, 2, 3, 4, 5, 6, 0]

  return (
    <form
      className="max-w-3xl space-y-8"
      onSubmit={(e) => {
        e.preventDefault()
        setMsg(''); setErr('')
        const dates = closed.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean)
        if (dates.some((d) => !/^\d{4}-\d{2}-\d{2}$/.test(d))) return setErr('Tanggal libur ditulis YYYY-MM-DD, satu per baris. Contoh: 2026-12-25')
        start(async () => {
          const r = await saveSettingsAction({ ...s, closed_dates: dates })
          if (r.ok) { setS(r.data); setClosed(r.data.closed_dates.join('\n')); setMsg('Pengaturan tersimpan') } else setErr(r.error)
        })
      }}
    >
      <h1 className="font-display text-4xl font-bold tracking-tight">Pengaturan</h1>

      <Section title="Tentang tempat">
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Nama tempat" id="bn"><input id="bn" className="field" value={s.brand_name} onChange={(e) => set('brand_name', e.target.value)} maxLength={40} required /></F>
          <F label="Zona waktu" id="tz"><input id="tz" className="field" value={s.timezone} onChange={(e) => set('timezone', e.target.value)} /></F>
          <F label="Judul besar (beranda)" id="hl" wide>
            <textarea id="hl" rows={2} className="field min-h-[84px]" value={s.headline} onChange={(e) => set('headline', e.target.value)} maxLength={60} placeholder="Pilih jam, langsung main." />
            <p className="mt-1 text-xs text-ink-500">Tekan Enter untuk pindah baris. Tanda “&amp;” di tengah otomatis dapat barisnya sendiri, jadi “Choose &amp; Play” tampil tiga baris.</p>
          </F>
          <F label="Kalimat di bawah judul" id="tg" wide><input id="tg" className="field" value={s.tagline} onChange={(e) => set('tagline', e.target.value)} maxLength={140} /></F>
          <F label="Alamat" id="ad" wide><input id="ad" className="field" value={s.address} onChange={(e) => set('address', e.target.value)} maxLength={160} /></F>
          <F label="Nomor WhatsApp" id="wa"><input id="wa" className="field" inputMode="tel" value={s.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} placeholder="08123456789" /></F>
          <F label="Telepon" id="ph"><input id="ph" className="field" inputMode="tel" value={s.phone} onChange={(e) => set('phone', e.target.value)} /></F>
        </div>
      </Section>

      <Section title="Jam buka">
        <div className="space-y-2">
          {order.map((i) => {
            const h = s.hours[String(i)]
            const upd = (patch: Partial<typeof h>) => set('hours', { ...s.hours, [String(i)]: { ...h, ...patch } })
            return (
              <div key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-ink-200 p-3">
                <label className="flex w-32 items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5 accent-grape" checked={h.open} onChange={(e) => upd({ open: e.target.checked })} />{DAY_NAMES[i]}</label>
                {h.open ? (
                  <>
                    <input aria-label={`Buka ${DAY_NAMES[i]}`} type="time" className="field !w-auto !py-2" value={h.from} onChange={(e) => upd({ from: e.target.value })} />
                    <span>sampai</span>
                    <input aria-label={`Tutup ${DAY_NAMES[i]}`} type="time" className="field !w-auto !py-2" value={h.to} onChange={(e) => upd({ to: e.target.value })} />
                  </>
                ) : <span className="text-ink-500">Tutup</span>}
              </div>
            )
          })}
        </div>
        <F label="Tanggal libur (satu per baris, YYYY-MM-DD)" id="cd"><textarea id="cd" className="field mt-4 min-h-[90px] font-mono text-sm" value={closed} onChange={(e) => setClosed(e.target.value)} placeholder="2026-12-25" /></F>
      </Section>

      <Section title="Aturan booking">
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Jarak antar jam mulai (menit)" id="si"><input id="si" type="number" className="field" value={s.slot_interval_mins} onChange={(e) => set('slot_interval_mins', num(e.target.value))} /></F>
          <F label="Jeda bersih-bersih antar sesi (menit)" id="bf"><input id="bf" type="number" className="field" value={s.buffer_mins} onChange={(e) => set('buffer_mins', num(e.target.value))} /></F>
          <F label="Booking paling lambat sebelum mulai (menit)" id="mn"><input id="mn" type="number" className="field" value={s.min_notice_mins} onChange={(e) => set('min_notice_mins', num(e.target.value))} /></F>
          <F label="Booking paling jauh (hari)" id="ma"><input id="ma" type="number" className="field" value={s.max_advance_days} onChange={(e) => set('max_advance_days', num(e.target.value))} /></F>
          <F label="Batal online paling lambat sebelum mulai (menit)" id="cb"><input id="cb" type="number" className="field" value={s.cancel_before_mins} onChange={(e) => set('cancel_before_mins', num(e.target.value))} /></F>
          <F label="Maksimal orang" id="mp"><input id="mp" type="number" className="field" value={s.max_pax} onChange={(e) => set('max_pax', num(e.target.value))} /></F>
        </div>
      </Section>

      {err && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{err}</p>}
      {msg && <p role="status" className="rounded-xl bg-mint-100 p-3 text-sm font-semibold">{msg}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? 'Menyimpan…' : 'Simpan pengaturan'}</button>
    </form>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-chunk border border-ink-200 bg-white p-5 sm:p-6">
      <h2 className="mb-4 font-display text-xl font-bold">{title}</h2>
      {children}
    </section>
  )
}
function F({ label, id, wide, children }: { label: string; id: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={wide ? 'sm:col-span-2' : ''}><label className="label" htmlFor={id}>{label}</label>{children}</div>
}
