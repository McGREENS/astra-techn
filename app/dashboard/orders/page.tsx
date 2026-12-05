'use client'

import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'

import { useRequireRole } from '@/components/auth/guards'
import { PageLoader } from '@/components/auth/page-loader'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { OrdersTable } from '@/components/dashboard/orders-table'
import { NewOrderForm } from '@/components/dashboard/new-order-form'
import { OrderStatusBadge } from '@/components/dashboard/order-status-badge'
import { SELLER_NAV } from '@/components/dashboard/seller-nav'
import { getSellerOrders } from '@/lib/orders/actions'
import type { OrderWithItems } from '@/lib/orders/actions'
import type { OrderStatus } from '@/lib/db/schema'

/* ------------------------------------------------------------------ */
/* Status filter tabs                                                  */
/* ------------------------------------------------------------------ */

const FILTERS: { label: string; value: OrderStatus | 'all' }[] = [
  { label: 'All',       value: 'all'       },
  { label: 'Pending',   value: 'pending'   },
  { label: 'Accepted',  value: 'assigned'  },
  { label: 'Collected', value: 'picked_up' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Cancelled', value: 'cancelled' },
]

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function OrdersPage() {
  const { user, loading } = useRequireRole('seller')

  const [orders,   setOrders]   = useState<OrderWithItems[]>([])
  const [fetching, setFetching] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [filter,   setFilter]   = useState<OrderStatus | 'all'>('all')

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    setOrders(await getSellerOrders(uid))
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'seller') return <PageLoader />

  const handleOrderUpdated = (id: string, status: OrderStatus) => {
    setOrders(prev => prev.map(o => o.id === id ? { ...o, status } : o))
  }

  const filtered = filter === 'all' ? orders : orders.filter(o => o.status === filter)

  /* Count per status for badge numbers */
  const counts = orders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] ?? 0) + 1
    return acc
  }, {})

  return (
    <DashboardShell user={user} navItems={SELLER_NAV}>

      {/* Page header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">Orders</h1>
          <p className="mt-0.5 text-sm text-[#8D8E91]">
            {orders.length} order{orders.length !== 1 ? 's' : ''} total
          </p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="inline-flex shrink-0 items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
          <Plus size={14} /> New order
        </button>
      </div>

      {/* Status filter tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {FILTERS.map(f => {
          const count  = f.value === 'all' ? orders.length : (counts[f.value] ?? 0)
          const active = filter === f.value
          return (
            <button key={f.value} type="button"
              onClick={() => setFilter(f.value)}
              className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                  : 'border-[#E9E9EA] bg-white text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D]'
              }`}>
              {f.label}
              {count > 0 && (
                <span className={`grid min-w-[18px] place-items-center px-0.5 text-[10px] font-bold ${
                  active ? 'bg-white/20' : 'bg-[#F9F9FA]'
                }`}>
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* Table */}
      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-12 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading orders…
        </div>
      ) : (
        <OrdersTable
          orders={filtered}
          sellerId={user.id}
          onOrderUpdated={handleOrderUpdated}
          emptyMessage={
            filter === 'all'
              ? 'No orders yet. Share your store link to start receiving orders.'
              : `No ${filter.replace('_', ' ')} orders.`
          }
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
