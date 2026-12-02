import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title:       'Create a Seller Account',
  description: 'Sign up as an Astra seller. Get your own shareable order link, manage products and services, and dispatch riders for same-day delivery across Ghana.',
  alternates:  { canonical: '/signup/seller' },
  openGraph: {
    title:       'Create a Seller Account | Astra Technologies',
    description: 'Get your shareable order link and start accepting deliveries today. Free to join.',
  },
}

export default function SellerSignupLayout({ children }: { children: ReactNode }) {
  return <>{children}</>
}
