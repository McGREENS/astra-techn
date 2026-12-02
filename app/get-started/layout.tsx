import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title:       'Get Started',
  description: 'Create your free Astra Technologies account. Join as a seller to start taking delivery orders, or sign up as a rider to earn delivering in your area.',
  alternates:  { canonical: '/get-started' },
  openGraph: {
    title:       'Get Started | Astra Technologies',
    description: 'Join Astra as a seller or rider. Free to sign up — start delivering in minutes.',
  },
}

export default function GetStartedLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
