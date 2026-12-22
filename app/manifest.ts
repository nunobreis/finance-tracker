import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/dashboard',
    name: 'Norte',
    short_name: 'Norte',
    description: 'Personal finance tracking',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    theme_color: '#0D1525',
    background_color: '#0D1525',
    icons: [
      { src: '/icon.png', sizes: '512x512', type: 'image/png' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
      { src: '/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }
}
