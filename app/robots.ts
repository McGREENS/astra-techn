import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://astra.africa'
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/s/'],
        disallow: [
          '/dashboard',
          '/admin',
          '/rider',
          '/company',
          '/onboarding',
          '/reset-password',
          '/api/',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
