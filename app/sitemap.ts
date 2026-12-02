import type { MetadataRoute } from 'next'

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? 'https://astra.africa'
  const now  = new Date()

  return [
    {
      url:              `${base}/`,
      lastModified:     now,
      changeFrequency:  'weekly',
      priority:         1,
    },
    {
      url:              `${base}/get-started`,
      lastModified:     now,
      changeFrequency:  'monthly',
      priority:         0.9,
    },
    {
      url:              `${base}/login`,
      lastModified:     now,
      changeFrequency:  'yearly',
      priority:         0.5,
    },
    {
      url:              `${base}/signup/seller`,
      lastModified:     now,
      changeFrequency:  'monthly',
      priority:         0.8,
    },
    {
      url:              `${base}/signup/rider`,
      lastModified:     now,
      changeFrequency:  'monthly',
      priority:         0.7,
    },
  ]
}
