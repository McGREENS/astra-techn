'use client'

import { useState } from 'react'
import {
  CheckCircle2, MapPin, Package,
  Phone, Truck, User, X, XCircle,
} from 'lucide-react'

import { OrderStatusBadge } from './order-status-badge'
import { cancelOrder, sellerAdvanceOrder } from '@/lib/orders/actions'
import type { OrderWithItems } from '@/lib/orders/actions'
import type { OrderStatus } from '@/lib/db/schema'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}
function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/* ------------------------------------------------------------------ */
/* Status journey timeline                                             */
/* ------------------------------------------------------------------ */

const JOURNEY: { status: OrderStatus; sellerLabel: string; detail: string }[] = [
  { status: 'pending',   sellerLabel: 'Order received',    detail: 'New order — waiting for your acceptance.' },
  { status: 'assigned',  sellerLabel: 'Order accepted',    detail: 'You accepted this order. Arrange a rider to collect it.' },
  { status: 'picked_up', sellerLabel: 'Collected by rider', detail: 'Rider has collected the order from your location.' },
  { status: 'delivered', sellerLabel: 'Delivered',          detail: 'Order successfully delivered to the customer.' },
]

const STATUS_ORDER: OrderStatus[] = ['pending', 'assigned', 'picked_up', 'delivered']

function StatusTimeline({ current }: { current: OrderStatus }) {
  if (current === 'cancelled') {
    return (
      <div className="flex items-center gap-3 border border-red-100 bg-red-50 px-4 py-3">
        <XCircle size={15} className="shrink-0 text-red-400" />
        <p className="text-sm text-red-600">This order was cancelled.</p>
      </div>
    )
  }

  const currentIdx = STATUS_ORDER.indexOf(current)

  return (
    <ol className="flex flex-col">
      {JOURNEY.map((step, i) => {
        const done   = i < currentIdx
        const active = i === currentIdx
        const future = i > currentIdx
        const last   = i === JOURNEY.length - 1

        return (
          <li key={step.status} className="flex gap-3">
            {/* Dot + connector line */}
            <div className="flex flex-col items-center">
              <div className={`grid size-6 shrink-0 place-items-center border-2 transition-all ${
                done   ? 'border-[#0B0B0D] bg-[#0B0B0D]' :
                active ? 'border-[#0B0B0D] bg-white'     :
                         'border-[#E9E9EA] bg-white'
              }`}>
                {done
                  ? <CheckCircle2 size={11} className="text-white" />
                  : <span className={`size-1.5 rounded-full ${active ? 'bg-[#0B0B0D]' : 'bg-[#E9E9EA]'}`} />
                }
              </div>
              {!last && (
                <div className={`w-0.5 my-1 flex-1 min-h-[18px] ${done ? 'bg-[#0B0B0D]' : 'bg-[#E9E9EA]'}`} />
              )}
            </div>
            {/* Label */}
            <div className="pb-4 pt-0.5 min-w-0">
              <p className={`text-sm font-medium leading-tight ${future ? 'text-[#C9CACD]' : 'text-[#0B0B0D]'}`}>
                {step.sellerLabel}
              </p>
              {(done || active) && (
                <p className="mt-0.5 text-xs text-[#8D8E91]">{step.detail}</p>
              )}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* Next action                                                         */
/* ------------------------------------------------------------------ */

type AdvanceTarget = Extract<OrderStatus, 'assigned' | 'picked_up' | 'delivered'>

const NEXT_ACTION: Partial<Record<OrderStatus, {
  label:       string
  to:          AdvanceTarget
  description: string
}>> = {
  pending: {
    to:          'assigned',
    label:       'Accept order',
    description: 'Confirm you have received this order and will prepare it for the rider.',
  },
  assigned: {
    to:          'picked_up',
    label:       'Mark as collected',
    description: 'Confirm the rider has collected the order from your location.',
  },
  picked_up: {
    to:          'delivered',
    label:       'Mark as delivered',
    description: 'Confirm the order has been delivered to the customer.',
  },
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function OrderDetailModal({
  order,
  sellerId,
  onClose,
  onUpdated,
}: {
  order:     OrderWithItems
  sellerId:  string
  onClose:   () => void
  onUpdated: (id: string, status: OrderStatus) => void
}) {
  const [working, setWorking] = useState(false)
  const [error,   setError]   = useState<string | null>(null)

  const total      = order.items.reduce((s, it) => s + it.unitPrice * it.quantity, 0)
  const nextAction = NEXT_ACTION[order.status]
  const canCancel  = order.status === 'pending' || order.status === 'assigned'

  const advance = async () => {
    if (!nextAction) return
    setWorking(true); setError(null)
    try {
      const res = await sellerAdvanceOrder(order.id, sellerId, nextAction.to)
      if (!res.ok) { setError(res.error ?? 'Something went wrong.'); return }
      onUpdated(order.id, nextAction.to)
    } catch {
      setError('Network error — please try again.')
    } finally {
      setWorking(false)
    }
  }

  const cancel = async () => {
    if (!confirm('Cancel this order?')) return
    setWorking(true); setError(null)
    try {
      const res = await cancelOrder(order.id, sellerId)
      if (!res.ok) { setError('Could not cancel this order.'); return }
      onUpdated(order.id, 'cancelled')
    } catch {
      setError('Network error — please try again.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className="flex w-full max-w-lg flex-col bg-white shadow-2xl"
        style={{ maxHeight: '92dvh' }}>

        {/* Handle (mobile) */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1 w-10 bg-[#E9E9EA]" />
        </div>

        {/* Header */}
        <div className="flex shrink-0 items-start justify-between border-b border-[#E9E9EA] px-5 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-mono text-sm font-semibold text-[#0B0B0D]">
                #{order.id.slice(0, 8).toUpperCase()}
              </span>
              <OrderStatusBadge status={order.status} />
            </div>
            <p className="mt-1 text-xs text-[#8D8E91]">Placed {fmtDate(order.createdAt)}</p>
          </div>
          <button type="button" onClick={onClose}
            className="ml-4 grid size-7 shrink-0 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <X size={16} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto">

          {/* Customer */}
          <div className="border-b border-[#E9E9EA] px-5 py-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-[#8D8E91]">
              Customer
            </p>
            <div className="flex flex-col gap-2 text-sm">
              <div className="flex items-center gap-2 text-[#0B0B0D]">
                <User size={13} className="shrink-0 text-[#C9CACD]" />
                {order.customerName}
              </div>
              <div className="flex items-center gap-2">
                <Phone size={13} className="shrink-0 text-[#C9CACD]" />
                <a href={`tel:${order.customerPhone}`}
                  className="text-[#0B0B0D] hover:underline">{order.customerPhone}</a>
              </div>
              <div className="flex items-start gap-2 text-[#0B0B0D]">
                <MapPin size={13} className="mt-0.5 shrink-0 text-[#C9CACD]" />
                {order.deliveryAddress}
              </div>
              {order.note && (
                <div className="flex items-start gap-2 text-[#8D8E91]">
                  <Truck size={13} className="mt-0.5 shrink-0 text-[#C9CACD]" />
                  <span className="italic">{order.note}</span>
                </div>
              )}
            </div>
          </div>

          {/* Items */}
          <div className="border-b border-[#E9E9EA] px-5 py-4">
            <p className="mb-3 text-[11px] font-semibold uppercase tracking-widest text-[#8D8E91]">
              Items
            </p>
            <div className="flex flex-col gap-1.5">
              {order.items.map((it) => (
                <div key={it.id}
                  className="flex items-center justify-between gap-3 border border-[#E9E9EA] bg-[#F9F9FA] px-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Package size={13} className="shrink-0 text-[#C9CACD]" />
                    <span className="truncate text-sm text-[#0B0B0D]">{it.productName}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 text-sm">
                    <span className="text-[#8D8E91]">× {it.quantity}</span>
                    <span className="font-medium text-[#0B0B0D]">
                      {it.unitPrice > 0 ? fmt(it.unitPrice * it.quantity) : '—'}
                    </span>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-[#E9E9EA] pt-2 text-sm font-semibold text-[#0B0B0D]">
                <span>Total</span>
                <span>{total > 0 ? fmt(total) : '—'}</span>
              </div>
            </div>
          </div>

          {/* Journey */}
          <div className="px-5 py-4">
            <p className="mb-4 text-[11px] font-semibold uppercase tracking-widest text-[#8D8E91]">
              Order journey
            </p>
            <StatusTimeline current={order.status} />
          </div>
        </div>

        {/* Footer — action buttons */}
        {(nextAction || canCancel) && (
          <div className="shrink-0 border-t border-[#E9E9EA] px-5 py-4">
            {error && (
              <p className="mb-3 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </p>
            )}
            <div className="flex items-stretch gap-2">
              {nextAction && (
                <button type="button" onClick={advance} disabled={working}
                  className="flex flex-1 items-center justify-center gap-2 bg-[#0B0B0D] px-4 py-3 text-sm font-medium text-white hover:bg-[#3A3D44] disabled:opacity-60 transition">
                  {working
                    ? <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    : <CheckCircle2 size={15} />
                  }
                  {working ? 'Updating…' : nextAction.label}
                </button>
              )}
              {canCancel && (
                <button type="button" onClick={cancel} disabled={working}
                  className="flex shrink-0 items-center gap-1.5 border border-[#E9E9EA] px-4 py-3 text-sm text-[#8D8E91] hover:border-red-200 hover:text-red-500 disabled:opacity-50 transition">
                  <XCircle size={15} />
                  <span className="hidden sm:inline">Cancel order</span>
                  <span className="sm:hidden">Cancel</span>
                </button>
              )}
            </div>
            {nextAction && (
              <p className="mt-2 text-center text-[11px] text-[#8D8E91]">
                {nextAction.description}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
