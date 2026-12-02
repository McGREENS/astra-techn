export const SERVICE_CATEGORIES = [
  'Cleaning & Housekeeping',
  'Beauty & Wellness',
  'Repairs & Maintenance',
  'Tutoring & Education',
  'Photography & Video',
  'Catering & Cooking',
  'Tailoring & Alterations',
  'Moving & Logistics',
  'Events & Entertainment',
  'Health & Fitness',
  'IT & Tech Support',
  'Other',
] as const

export type ServiceCategory = typeof SERVICE_CATEGORIES[number]

export const PRICING_MODEL_LABELS: Record<string, string> = {
  fixed:  'Fixed fee',
  hourly: 'Hourly rate',
  from:   'Starting from',
}

export const DELIVERY_TYPE_LABELS: Record<string, string> = {
  to_customer: 'I go to the customer',
  at_location: 'Customer comes to me',
  remote:      'Remote / online',
}

/* ------------------------------------------------------------------ */
/* Pure helper functions (safe to import in client components)        */
/* ------------------------------------------------------------------ */

import type { Service } from '@/lib/db/schema'

export function parseInclusions(json: string | null): string[] {
  if (!json) return []
  try { return JSON.parse(json) as string[] }
  catch { return [] }
}

export function fmtServicePrice(service: Service): string {
  if (service.price === 0) return 'Quote on request'
  const amount = (service.price / 100).toLocaleString('en-US', {
    style: 'currency', currency: 'USD',
  })
  if (service.pricingModel === 'hourly') return `${amount}/hr`
  if (service.pricingModel === 'from')   return `From ${amount}`
  return amount
}
