import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title:       'Become a Rider',
  description: 'Join the Astra rider network in Ghana. Earn per delivery, set your own schedule, and serve sellers in your area. Apply online in minutes.',
  alternates:  { canonical: '/signup/rider' },
  openGraph: {
    title:       'Become a Rider | Astra Technologies',
    description: 'Earn per delivery. Set your own hours. Join the Astra rider network in Ghana.',
  },
}

export default function RiderSignupLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
