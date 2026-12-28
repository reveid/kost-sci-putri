import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Kost SCI Putri',
    short_name: 'Kost SCI',
    description:
      'Sistem Manajemen Kost Terpadu untuk cabang Kost SCI 1, SCI 2, SCI 3, dan SCI 4.',
    start_url: '/',
    display: 'standalone',
    background_color: '#F0EFEB',
    theme_color: '#132147',
    orientation: 'portrait',
    lang: 'id',
    icons: [
      {
        src: '/icons/icon-192x192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icons/icon-512x512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
