import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name:             'Astra Technologies',
    short_name:       'Astra',
    description:      'Turn every post into a delivery-ready order. Instant rider dispatch for social commerce sellers.',
    start_url:        '/',
    display:          'standalone',
    background_color: '#ffffff',
    theme_color:      '#0B0B0D',
    orientation:      'portrait',
    icons: [
      { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
      { src: '/Astra-Logo/PNG/astra-mark-black.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
