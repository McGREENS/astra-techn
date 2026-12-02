import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Montserrat } from 'next/font/google'
import { AuthProvider } from '@/components/auth/auth-provider'
import './globals.css'

const montserrat = Montserrat({
  variable: '--font-montserrat',
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  display: 'swap',
})

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'https://astra.africa'

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),

  title: {
    default:  'Astra Technologies | Delivery for Social Sellers in Ghana',
    template: '%s | Astra Technologies',
  },

  description:
    'Astra Technologies connects social commerce sellers in Ghana with on-demand riders. Share one link, receive orders, and get same-day delivery — no app needed.',

  keywords: [
    'delivery Ghana',
    'social commerce delivery',
    'Instagram seller delivery Ghana',
    'TikTok seller delivery',
    'on-demand rider dispatch',
    'seller order link Ghana',
    'e-commerce delivery Africa',
    'last-mile delivery Ghana',
    'Astra Technologies Ghana',
    'delivery for small businesses Ghana',
    'order management sellers',
    'rider network Ghana',
  ],

  authors:   [{ name: 'Astra Technologies', url: APP_URL }],
  creator:   'Astra Technologies',
  publisher: 'Astra Technologies',

  openGraph: {
    type:        'website',
    url:         APP_URL,
    siteName:    'Astra Technologies',
    title:       'Astra Technologies | Delivery for Social Sellers in Ghana',
    description: 'Share one link. Receive orders. Get same-day delivery. The delivery layer built for African social commerce sellers.',
    images: [
      {
        url:    '/Astra-Logo/PNG/astra-logo-black.png',
        width:  1200,
        height: 630,
        alt:    'Astra Technologies — Delivery for Social Sellers',
      },
    ],
    locale: 'en_GH',
  },

  twitter: {
    card:        'summary_large_image',
    title:       'Astra Technologies | Delivery for Social Sellers in Ghana',
    description: 'Share one link. Receive orders. Get same-day delivery. Built for African social commerce sellers.',
    images:      ['/Astra-Logo/PNG/astra-logo-black.png'],
    creator:     '@astratechnologies',
    site:        '@astratechnologies',
  },

  alternates: {
    canonical: APP_URL,
  },

  icons: {
    icon: [
      { url: '/favicon-32x32.png', sizes: '32x32',   type: 'image/png' },
      { url: '/icon-192x192.png',  sizes: '192x192', type: 'image/png' },
    ],
    apple:    { url: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    shortcut: '/favicon-32x32.png',
  },

  manifest: '/manifest.webmanifest',

  robots: {
    index:    true,
    follow:   true,
    googleBot: {
      index:               true,
      follow:              true,
      'max-image-preview': 'large',
      'max-snippet':       -1,
    },
  },

  // verification: {
  //   google: 'REPLACE_WITH_GOOGLE_SEARCH_CONSOLE_TOKEN',
  // },
}

export const viewport: Viewport = {
  colorScheme:  'light',
  themeColor:   '#0B0B0D',
  width:        'device-width',
  initialScale: 1,
  maximumScale: 5,
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={montserrat.variable} suppressHydrationWarning>
      <body className="antialiased" suppressHydrationWarning>
        <AuthProvider>{children}</AuthProvider>
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
