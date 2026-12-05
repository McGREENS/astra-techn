'use client'

import { useState } from 'react'
import { OrderStatusBadge } from './order-status-badge'
import { OrderDetailModal } from './order-detail-modal'
import type { OrderWithItems } from '@/lib/orders/actions'
import type { OrderStatus } from '@/lib/db/schema'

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

export function OrdersTable({
  orders,
  sellerId,
  onOrderUpdated,
  emptyMessage = 'No orders yet. Share your store link to start receiving orders.',
}: {
  orders:         OrderWithItems[]
  sellerId:       string
  onOrderUpdated: (id: string, status: OrderStatus) => void
  emptyMessage?:  string
}) {
  const [selected, setSelected] = useState<OrderWithItems | null>(null)

  if (!orders.length) {
    return (
      <div className="border border-dashed border-[#E9E9EA] bg-white px-6 py-16 text-center">
        <p className="text-sm font-medium text-[#0B0B0D]">No orders</p>
        <p className="mt-1 text-sm text-[#8D8E91]">{emptyMessage}</p>
      </div>
    )
  }

  const handleUpdated = (id: string, status: OrderStatus) => {
    onOrderUpdated(id, status)
    // Keep modal open but reflect new status
    setSelected(prev => prev?.id === id ? { ...prev, status } : prev)
  }

  return (
    <>
      <div className="overflow-hidden border border-[#E9E9EA] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-sm">
            <thead>
              <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                <th className="px-4 py-3 w-28">Order</th>
                <th className="px-4 py-3">Customer</th>
                <th className="hidden px-4 py-3 md:table-cell">Address</th>
                <th className="px-4 py-3">Status</th>
                <th className="hidden px-4 py-3 text-right sm:table-cell">Total</th>
                <th className="px-4 py-3 text-right">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9E9EA]">
              {orders.map((o) => {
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
                    <td className="hidden px-4 py-3 text-sm text-[#8D8E91] md:table-cell">
                      <span className="line-clamp-1">{o.deliveryAddress}</span>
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
      </div>

      {selected && (
        <OrderDetailModal
          order={selected}
          sellerId={sellerId}
          onClose={() => setSelected(null)}
          onUpdated={handleUpdated}
        />
      )}
    </>
  )
}
