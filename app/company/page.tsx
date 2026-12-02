'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Bike, Building2, CheckCircle2, Clock,
  LayoutDashboard, MapPin, ReceiptText,
} from 'lucide-react'

import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageLoader } from '@/components/auth/page-loader'
import { useRequireRole } from '@/components/auth/guards'
import { getCompanyRiders, getCompanyOrders } from '@/lib/company/actions'
import type { SafeUser } from '@/lib/auth/types'
import type { NavItem } from '@/components/dashboard/sidebar'
import type { Order } from '@/lib/db/schema'

/* ------------------------------------------------------------------ */
/* Nav                                                                 */
/* ------------------------------------------------------------------ */

const COMPANY_NAV: NavItem[] = [
  { label: 'Overview', href: '/company', icon: LayoutDashboard, exact: true },
]

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

function fmtDateTime(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

const STATUS_CFG: Record<string, { dot: string; label: string }> = {
  pending:   { dot: 'bg-amber-400',   label: 'Pending'      },
  assigned:  { dot: 'bg-blue-400',    label: 'Assigned'     },
  picked_up: { dot: 'bg-indigo-400',  label: 'On the way'   },
  delivered: { dot: 'bg-emerald-500', label: 'Delivered'    },
  cancelled: { dot: 'bg-[#C9CACD]',   label: 'Cancelled'    },
}

const RIDER_STATUS_CFG: Record<string, { dot: string; label: string }> = {
  pending:   { dot: 'bg-amber-400',   label: 'Pending review' },
  approved:  { dot: 'bg-emerald-500', label: 'Active'         },
  suspended: { dot: 'bg-red-400',     label: 'Suspended'      },
}

/* ------------------------------------------------------------------ */
/* Stat card                                                           */
/* ------------------------------------------------------------------ */

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="border border-[#E9E9EA] bg-white px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">{label}</p>
      <p className="mt-1.5 text-2xl font-light text-[#0B0B0D]">{value}</p>
      {sub && <p className="mt-0.5 text-xs text-[#C9CACD]">{sub}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CompanyDashboardPage() {
  const { user, loading } = useRequireRole('delivery_company')

  const [riders,       setRiders]       = useState<SafeUser[]>([])
  const [recentOrders, setRecentOrders] = useState<Order[]>([])
  const [fetching,     setFetching]     = useState(true)

  const load = useCallback(async (u: SafeUser) => {
    setFetching(true)
    const [r, o] = await Promise.all([
      getCompanyRiders(u.id),
      getCompanyOrders(u.id),
    ])
    setRiders(r)
    setRecentOrders(o)
    setFetching(false)
  }, [])

  useEffect(() => {
    if (user && user.role === 'delivery_company') load(user)
  }, [user, load])

  if (loading || !user || user.role !== 'delivery_company') return <PageLoader />

  /* ---- Derived stats ---- */
  const activeRiders    = riders.filter(r => r.riderStatus === 'approved').length
  const pendingRiders   = riders.filter(r => r.riderStatus === 'pending').length
  const deliveredToday  = recentOrders.filter(o => {
    if (o.status !== 'delivered' || !o.updatedAt) return false
    const d = new Date(o.updatedAt)
    const now = new Date()
    return d.getDate() === now.getDate() &&
           d.getMonth() === now.getMonth() &&
           d.getFullYear() === now.getFullYear()
  }).length
  const inProgress = recentOrders.filter(
    o => o.status === 'assigned' || o.status === 'picked_up'
  ).length

  return (
    <DashboardShell user={user} navItems={COMPANY_NAV}>

      {/* Page header */}
      <div className="mb-7">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center border border-[#E9E9EA] bg-white text-[#8D8E91]">
            <Building2 size={18} />
          </div>
          <div>
            <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">
              {user.businessName ?? user.name}
            </h1>
            <p className="text-sm text-[#8D8E91]">Delivery company dashboard</p>
          </div>
        </div>
      </div>

      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-10 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading…
        </div>
      ) : (
        <>
          {/* Stats row */}
          <div className="mb-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Active riders"   value={activeRiders}   sub="Approved" />
            <StatCard label="Pending review"  value={pendingRiders}  sub="Riders awaiting approval" />
            <StatCard label="In progress"     value={inProgress}     sub="Active deliveries" />
            <StatCard label="Delivered today" value={deliveredToday} sub="Completed today" />
          </div>

          {/* Riders section */}
          <div className="mb-7">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-[#8D8E91]">
                Your riders
              </h2>
              <span className="text-xs text-[#C9CACD]">{riders.length} total</span>
            </div>

            {riders.length === 0 ? (
              <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-14 text-center">
                <Bike size={24} className="mb-3 text-[#C9CACD]" />
                <p className="font-medium text-[#0B0B0D]">No riders yet</p>
                <p className="mt-1 text-sm text-[#8D8E91]">
                  Riders who register with your company code will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden border border-[#E9E9EA] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[480px] text-sm">
                    <thead>
                      <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                        <th className="px-4 py-3">Rider</th>
                        <th className="px-4 py-3">Vehicle</th>
                        <th className="hidden px-4 py-3 md:table-cell">Area</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="hidden px-4 py-3 text-right md:table-cell">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E9EA]">
                      {riders.map(r => {
                        const st = RIDER_STATUS_CFG[r.riderStatus ?? 'pending'] ?? RIDER_STATUS_CFG.pending
                        return (
                          <tr key={r.id} className="hover:bg-[#F9F9FA] transition-colors">
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {r.photoDataUrl ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={r.photoDataUrl} alt=""
                                    className="size-8 object-cover border border-[#E9E9EA]" />
                                ) : (
                                  <div className="grid size-8 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-xs font-bold text-[#8D8E91]">
                                    {r.name[0]?.toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <p className="font-medium text-[#0B0B0D]">{r.name}</p>
                                  <p className="text-xs text-[#8D8E91]">{r.email}</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-[#8D8E91] capitalize">
                              {r.vehicleType?.replace(/_/g, ' ') ?? '—'}
                              {r.plateNumber && (
                                <span className="ml-1 text-xs text-[#C9CACD]">· {r.plateNumber}</span>
                              )}
                            </td>
                            <td className="hidden px-4 py-3 text-sm text-[#8D8E91] md:table-cell">
                              {r.area ?? '—'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className={`size-2 rounded-full ${st.dot}`} />
                                <span className="text-xs text-[#8D8E91]">{st.label}</span>
                              </div>
                            </td>
                            <td className="hidden px-4 py-3 text-right text-xs text-[#C9CACD] md:table-cell">
                              {fmtDate(r.createdAt)}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          {/* Recent deliveries section */}
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-widest text-[#8D8E91]">
                Recent deliveries
              </h2>
              <span className="text-xs text-[#C9CACD]">{recentOrders.length} orders</span>
            </div>

            {recentOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-14 text-center">
                <ReceiptText size={24} className="mb-3 text-[#C9CACD]" />
                <p className="font-medium text-[#0B0B0D]">No deliveries yet</p>
                <p className="mt-1 text-sm text-[#8D8E91]">
                  Orders assigned to your riders will appear here.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden border border-[#E9E9EA] bg-white">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead>
                      <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Customer</th>
                        <th className="hidden px-4 py-3 md:table-cell">Address</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="hidden px-4 py-3 text-right md:table-cell">Date</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E9E9EA]">
                      {recentOrders.map(o => {
                        const st = STATUS_CFG[o.status] ?? STATUS_CFG.pending
                        return (
                          <tr key={o.id} className="hover:bg-[#F9F9FA] transition-colors">
                            <td className="px-4 py-3">
                              <span className="font-mono text-xs text-[#8D8E91]">
                                #{o.id.slice(0, 8).toUpperCase()}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#0B0B0D]">{o.customerName}</p>
                              <p className="text-xs text-[#8D8E91]">{o.customerPhone}</p>
                            </td>
                            <td className="hidden max-w-[200px] truncate px-4 py-3 text-sm text-[#8D8E91] md:table-cell">
                              <div className="flex items-center gap-1">
                                <MapPin size={11} className="shrink-0 text-[#C9CACD]" />
                                <span className="truncate">{o.deliveryAddress}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <span className={`size-2 rounded-full ${st.dot}`} />
                                <span className="text-xs text-[#8D8E91]">{st.label}</span>
                              </div>
                            </td>
                            <td className="hidden px-4 py-3 text-right text-xs text-[#C9CACD] md:table-cell">
                              <div className="flex items-center justify-end gap-1">
                                <Clock size={11} />
                                {fmtDateTime(o.createdAt)}
                              </div>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </DashboardShell>
  )
}
