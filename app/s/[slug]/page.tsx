import { notFound } from 'next/navigation'
import { Metadata } from 'next'

import { getSellerBySlug } from '@/lib/seller/actions'
import { getPublicProducts } from '@/lib/products/actions'
import { getPublicServices } from '@/lib/services/actions'
import { StoreClient } from './store-client'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const seller   = await getSellerBySlug(slug)
  const APP_URL  = process.env.NEXT_PUBLIC_APP_URL ?? 'https://astra.africa'

  if (!seller) {
    return {
      title:  'Store not found',
      robots: { index: false, follow: false },
    }
  }

  const name     = seller.businessName ?? 'Store'
  const category = seller.category ? ` | ${seller.category}` : ''
  const desc     = `Order from ${name}${seller.category ? `, ${seller.category}` : ''} — browse products and services and get same-day delivery powered by Astra Technologies.`
  const url      = `${APP_URL}/s/${slug}`
  const image    = seller.logoDataUrl ?? `${APP_URL}/Astra-Logo/PNG/astra-logo-black.png`

  return {
    title:       `${name}${category}`,
    description: desc,
    alternates:  { canonical: url },
    openGraph: {
      type:        'website',
      url,
      siteName:    'Astra Technologies',
      title:       `${name} | Order Online`,
      description: desc,
      images: [{ url: image, alt: name }],
      locale: 'en_GH',
    },
    twitter: {
      card:        'summary',
      title:       `${name} | Order Online`,
      description: desc,
      images:      [image],
    },
  }
}

export default async function PublicStorePage({ params }: Props) {
  const { slug }   = await params
  const seller     = await getSellerBySlug(slug)
  if (!seller) notFound()

  const [products, services] = await Promise.all([
    getPublicProducts(seller.id),
    getPublicServices(seller.id),
  ])

  return (
    <StoreClient
      seller={{
        id:            seller.id,
        businessName:  seller.businessName,
        logoDataUrl:   seller.logoDataUrl ?? null,
        pickupAddress: seller.pickupAddress ?? null,
        category:      seller.category ?? null,
        instagram:     seller.instagram ?? null,
        tiktok:        seller.tiktok ?? null,
      }}
      products={products}
      services={services}
      slug={slug}
    />
  )
}
