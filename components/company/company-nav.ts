import { Bike, LayoutDashboard, ReceiptText, Settings } from 'lucide-react'
import type { NavItem } from '@/components/dashboard/sidebar'

export const COMPANY_NAV: NavItem[] = [
  { label: 'Overview',   href: '/company',            icon: LayoutDashboard, exact: true },
  { label: 'Riders',     href: '/company/riders',     icon: Bike },
  { label: 'Deliveries', href: '/company/deliveries', icon: ReceiptText },
  { label: 'Settings',   href: '/company/settings',   icon: Settings },
]
