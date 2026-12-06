import type { MetadataRoute } from 'next'
import { getPublicInfo } from '@/lib/server/booking'

export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  let name = 'Playroom'
  try {
    name = (await getPublicInfo()).settings.brand_name
  } catch {
    /* pakai nama bawaan */
  }
  return {
    name,
    short_name: name.slice(0, 12),
    description: 'Booking private room: TV, PS5, karaoke, board games.',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF9FC',
    theme_color: '#5A3CF0',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
