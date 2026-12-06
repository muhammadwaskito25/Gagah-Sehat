'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { loginAction } from '@/app/actions/staff'

export default function LoginForm() {
  const router = useRouter()
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [error, setError] = useState('')
  const [pending, start] = useTransition()

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        setError('')
        start(async () => {
          const r = await loginAction(u, p)
          if (r.ok) {
            router.replace(r.data.role === 'admin' ? '/admin' : '/kasir')
            router.refresh()
          } else setError(r.error)
        })
      }}
      className="space-y-4"
    >
      <div>
        <label className="label" htmlFor="u">Username</label>
        <input id="u" className="field" value={u} onChange={(e) => setU(e.target.value)} autoComplete="username" autoCapitalize="none" required />
      </div>
      <div>
        <label className="label" htmlFor="p">Password</label>
        <input id="p" type="password" className="field" value={p} onChange={(e) => setP(e.target.value)} autoComplete="current-password" required />
      </div>
      {error && <p role="alert" className="rounded-xl bg-danger-100 p-3 text-sm font-semibold text-danger">{error}</p>}
      <button className="btn-primary w-full" disabled={pending || !u || !p}>{pending ? 'Masuk…' : 'Masuk'}</button>
    </form>
  )
}
