import type { Metadata } from 'next'
import AstraLanding from '@/components/astra-landing'

export const metadata: Metadata = {
  title: {
    absolute: 'Astra Technologies | Delivery for Social Sellers in Ghana',
  },
  description:
    'Astra Technologies gives every social seller in Ghana a delivery-ready order link. Share it on Instagram or TikTok, dispatch a rider instantly, and keep customers updated from post to doorstep.',
  alternates: { canonical: '/' },
  openGraph: {
    title:       'Astra Technologies | Delivery for Social Sellers in Ghana',
    description: 'One order link. Instant rider dispatch. Automatic delivery updates. Built for the way you already sell.',
    url:         '/',
  },
}

export default function Page() {
  return <AstraLanding />
}
