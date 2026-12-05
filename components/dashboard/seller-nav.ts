import {
  Briefcase, LayoutDashboard, Link2,
  Package, ReceiptText, Settings,
} from 'lucide-react'
import type { NavItem } from './sidebar'

export const SELLER_NAV: NavItem[] = [
  { label: 'Dashboard',  href: '/dashboard',          icon: LayoutDashboard, exact: true },
  { label: 'Orders',     href: '/dashboard/orders',   icon: ReceiptText },
  { label: 'Products',   href: '/dashboard/products', icon: Package },
  { label: 'Services',   href: '/dashboard/services', icon: Briefcase },
  { label: 'Order link', href: '/dashboard/link',     icon: Link2 },
  { label: 'Settings',   href: '/dashboard/settings', icon: Settings },
]
