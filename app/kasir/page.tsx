import { kasirLoadAction } from '@/app/actions/staff'
import { requireStaff } from '@/lib/server/auth'
import KasirClient from './KasirClient'

export const dynamic = 'force-dynamic'

export default async function KasirPage() {
  const s = await requireStaff()
  const r = await kasirLoadAction()
  return <KasirClient staffName={s.name} isAdmin={s.role === 'admin'} initial={r.ok ? r.data : null} />
}
