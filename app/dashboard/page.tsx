'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight, Briefcase, Copy, ExternalLink,
  LayoutDashboard, Link2, Package, Plus,
  ReceiptText, Settings,
} from 'lucide-react'

import { useRequireRole } from '@/components/auth/guards'
import { PageLoader } from '@/components/auth/page-loader'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { StatCard } from '@/components/dashboard/stat-card'
import { OrderStatusBadge } from '@/components/dashboard/order-status-badge'
import { OrderDetailModal } from '@/components/dashboard/order-detail-modal'
import { NewOrderForm } from '@/components/dashboard/new-order-form'
import { SELLER_NAV } from '@/components/dashboard/seller-nav'
import { getSellerOrders, getSellerStats, getSellerOrdersPerDay } from '@/lib/orders/actions'
import type { OrderWithItems, OrderStats, DailyOrderCount } from '@/lib/orders/actions'
import type { OrderStatus } from '@/lib/db/schema'
import { siteUrl, displayUrl } from '@/lib/site-url'
import { OrdersAreaChart, OrderStatusDonut } from '@/components/dashboard/charts'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function DashboardPage() {
  const { user, loading } = useRequireRole('seller')

  const [orders,   setOrders]   = useState<OrderWithItems[]>([])
  const [stats,    setStats]    = useState<OrderStats | null>(null)
  const [daily,    setDaily]    = useState<DailyOrderCount[]>([])
  const [fetching, setFetching] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [copied,   setCopied]   = useState(false)
  const [selected, setSelected] = useState<OrderWithItems | null>(null)

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    const [o, s, d] = await Promise.all([
      getSellerOrders(uid),
      getSellerStats(uid),
      getSellerOrdersPerDay(uid, 7),
    ])
    setOrders(o)
    setStats(s)
    setDaily(d)
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'seller') return <PageLoader />

  const orderLink    = user.slug ? displayUrl(`/s/${user.slug}`) : null
  const orderFullUrl = user.slug ? siteUrl(`/s/${user.slug}`) : null

  const copyLink = () => {
    if (!orderFullUrl) return
    navigator.clipboard.writeText(orderFullUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleOrderUpdated = (id: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o))
    setSelected(prev => prev?.id === id ? { ...prev, status } : prev)
    if (!stats) return
    const old = orders.find(o => o.id === id)
    if (!old) return
    const s = { ...stats }
    if (old.status === 'pending')   s.pending = Math.max(0, s.pending - 1)
    if (old.status === 'assigned' || old.status === 'picked_up') s.active = Math.max(0, s.active - 1)
    if (old.status === 'delivered') s.delivered = Math.max(0, s.delivered - 1)
    if (status === 'pending')   s.pending += 1
    if (status === 'assigned' || status === 'picked_up') s.active += 1
    if (status === 'delivered') s.delivered += 1
    if (status === 'cancelled') s.cancelled += 1
    setStats(s)
  }

  /* 5 most recent orders for the preview strip */
  const recentOrders = orders.slice(0, 5)

  return (
    <DashboardShell user={user} navItems={SELLER_NAV}>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">
          Welcome back, {user.name.split(' ')[0]}.
        </h1>
        <p className="mt-0.5 text-sm text-[#8D8E91]">
          Here's what's happening with your store today.
        </p>
      </div>

      {/* Order link banner */}
      {orderLink && (
        <div className="mb-6 border border-[#E9E9EA] bg-[#0B0B0D]">
          <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-widest text-[#8D8E91]">
                Your order link
              </p>
              <p className="mt-1.5 truncate text-sm font-medium text-white">{orderLink}</p>
              <p className="mt-1 text-xs text-[#3A3D44]">
                Share this link with customers to start receiving orders.
              </p>
            </div>
            <div className="flex shrink-0 gap-2">
              <button onClick={copyLink}
                className="inline-flex items-center gap-2 border border-[#3A3D44] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-[#C9CACD] hover:border-white hover:text-white transition">
                <Copy size={13} /> {copied ? 'Copied' : 'Copy'}
              </button>
              <a href={orderFullUrl ?? '#'} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-2 border border-white bg-white px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-[#0B0B0D] hover:bg-[#E9E9EA] transition">
                <ExternalLink size={13} /> Open
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="mb-6 grid gap-px bg-[#E9E9EA] sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total orders"      value={stats?.total     ?? 0} />
        <StatCard label="Pending"           value={stats?.pending   ?? 0} accent />
        <StatCard label="Active deliveries" value={stats?.active    ?? 0} />
        <StatCard label="Delivered"         value={stats?.delivered ?? 0} />
      </div>

      {/* Charts */}
      {!fetching && stats && stats.total > 0 && (
        <div className="mb-6 grid gap-5 lg:grid-cols-[1fr_260px]">
          <OrdersAreaChart data={daily} />
          <OrderStatusDonut stats={stats} />
        </div>
      )}

      {/* Empty state — no orders yet */}
      {!fetching && stats && stats.total === 0 && (
        <div className="mb-6 flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-14 text-center">
          <div className="mb-3 grid size-12 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-[#C9CACD]">
            <Package size={20} />
          </div>
          <p className="font-medium text-[#0B0B0D]">No orders yet</p>
          <p className="mt-1 max-w-xs text-sm text-[#8D8E91]">
            Share your order link with customers. Your order volume, delivery stats, and revenue will appear here once orders start coming in.
          </p>
          {orderFullUrl && (
            <button onClick={copyLink}
              className="mt-5 inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-5 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
              <Copy size={13} /> {copied ? 'Copied' : 'Copy order link'}
            </button>
          )}
        </div>
      )}

      {/* Recent orders preview */}
      {!fetching && recentOrders.length > 0 && (
        <div className="mb-6">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-[#8D8E91]">
              Recent orders
            </h2>
            <div className="flex items-center gap-3">
              <button onClick={() => setShowForm(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8D8E91] hover:text-[#0B0B0D] transition">
                <Plus size={13} /> New order
              </button>
              <Link href="/dashboard/orders"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8D8E91] hover:text-[#0B0B0D] transition">
                View all <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          <div className="overflow-hidden border border-[#E9E9EA] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-sm">
                <thead>
                  <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="hidden px-4 py-3 text-right sm:table-cell">Total</th>
                    <th className="px-4 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E9EA]">
                  {recentOrders.map(o => {
                    const total = o.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0)
                    return (
                      <tr key={o.id}
                        className="cursor-pointer hover:bg-[#F9F9FA] transition-colors"
                        onClick={() => setSelected(o)}>
                        <td className="px-4 py-3">
                          <span className="font-mono text-xs text-[#8D8E91]">
                            #{o.id.slice(0, 8).toUpperCase()}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-medium text-[#0B0B0D]">{o.customerName}</p>
                          <p className="text-xs text-[#8D8E91]">{o.customerPhone}</p>
                        </td>
                        <td className="px-4 py-3">
                          <OrderStatusBadge status={o.status} />
                        </td>
                        <td className="hidden px-4 py-3 text-right text-sm font-medium text-[#0B0B0D] sm:table-cell">
                          {total > 0 ? fmt(total) : '—'}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-[#C9CACD]">
                          {fmtDate(o.createdAt)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            {orders.length > 5 && (
              <div className="border-t border-[#E9E9EA]">
                <Link href="/dashboard/orders"
                  className="flex w-full items-center justify-center gap-2 py-3 text-xs font-medium text-[#8D8E91] hover:bg-[#F9F9FA] hover:text-[#0B0B0D] transition">
                  View all {orders.length} orders <ArrowRight size={13} />
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Store info strip */}
      {(user.businessName || user.category) && (
        <div className="flex flex-wrap gap-6 border border-[#E9E9EA] bg-white p-5 text-sm">
          {user.businessName && (
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#C9CACD]">Store</p>
              <p className="mt-0.5 font-medium text-[#0B0B0D]">{user.businessName}</p>
            </div>
          )}
          {user.category && (
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#C9CACD]">Category</p>
              <p className="mt-0.5 font-medium text-[#0B0B0D]">{user.category}</p>
            </div>
          )}
          {user.pickupAddress && (
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#C9CACD]">Pickup address</p>
              <p className="mt-0.5 font-medium text-[#0B0B0D]">{user.pickupAddress}</p>
            </div>
          )}
          {(user.instagram || user.tiktok) && (
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-[#C9CACD]">Social</p>
              <p className="mt-0.5 font-medium text-[#0B0B0D]">
                {[user.instagram, user.tiktok].filter(Boolean).join(' · ')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Order detail modal */}
      {selected && (
        <OrderDetailModal
          order={selected}
          sellerId={user.id}
          onClose={() => setSelected(null)}
          onUpdated={handleOrderUpdated}
        />
      )}

      {showForm && (
        <NewOrderForm
          sellerId={user.id}
          onSuccess={() => { setShowForm(false); load(user.id) }}
          onClose={() => setShowForm(false)}
        />
      )}
    </DashboardShell>
  )
}
