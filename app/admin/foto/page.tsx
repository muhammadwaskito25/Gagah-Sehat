import { getStore } from '@/lib/server/store'
import PhotoManager from './PhotoManager'

export const dynamic = 'force-dynamic'

export default async function Page() {
  const s = await (await getStore()).getSettings()
  return <PhotoManager initial={s.photos} />
}
