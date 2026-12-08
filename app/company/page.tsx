'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowRight, Bike, Building2, Clock, Package, ReceiptText,
} from 'lucide-react'

import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageLoader } from '@/components/auth/page-loader'
import { useRequireRole } from '@/components/auth/guards'
import { COMPANY_NAV } from '@/components/company/company-nav'
import {
  CompanyDeliveriesChart,
  CompanyStatusDonut,
  RiderPerformanceChart,
} from '@/components/company/company-charts'
import {
  getCompanyStats,
  getCompanyDeliveries,
  getCompanyDailyDeliveries,
  getCompanyRiderPerformance,
} from '@/lib/company/actions'
import type { CompanyDelivery, DailyDeliveryCount, RiderPerformance } from '@/lib/company/actions'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmtDateTime(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleString('en-US', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

const STATUS_CFG: Record<string, { dot: string; label: string }> = {
  pending:   { dot: 'bg-amber-400',   label: 'Pending'    },
  assigned:  { dot: 'bg-blue-400',    label: 'Accepted'   },
  picked_up: { dot: 'bg-indigo-400',  label: 'On the way' },
  delivered: { dot: 'bg-emerald-500', label: 'Delivered'  },
  cancelled: { dot: 'bg-[#C9CACD]',   label: 'Cancelled'  },
}

function StatCard({ label, value, sub, accent }: {
  label: string; value: string | number; sub?: string; accent?: boolean
}) {
  return (
    <div className={`border px-5 py-4 ${accent ? 'border-amber-200 bg-amber-50' : 'border-[#E9E9EA] bg-white'}`}>
      <p className="text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">{label}</p>
      <p className={`mt-1.5 text-2xl font-light ${accent ? 'text-amber-700' : 'text-[#0B0B0D]'}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-[#C9CACD]">{sub}</p>}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CompanyOverviewPage() {
  const { user, loading } = useRequireRole('delivery_company')

  const [stats,       setStats]       = useState<Awaited<ReturnType<typeof getCompanyStats>> | null>(null)
  const [deliveries,  setDeliveries]  = useState<CompanyDelivery[]>([])
  const [daily,       setDaily]       = useState<DailyDeliveryCount[]>([])
  const [performance, setPerformance] = useState<RiderPerformance[]>([])
  const [fetching,    setFetching]    = useState(true)

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    const [s, d, dl, perf] = await Promise.all([
      getCompanyStats(uid),
      getCompanyDeliveries(uid),
      getCompanyDailyDeliveries(uid, 7),
      getCompanyRiderPerformance(uid),
    ])
    setStats(s)
    setDeliveries(d)
    setDaily(dl)
    setPerformance(perf)
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'delivery_company') return <PageLoader />

  const activeDeliveries = deliveries.filter(o => o.status === 'assigned' || o.status === 'picked_up')
  const hasData = (stats?.totalDeliveries ?? 0) > 0 || (stats?.inProgress ?? 0) > 0

  return (
    <DashboardShell user={user} navItems={COMPANY_NAV}>

      {/* Header */}
      <div className="mb-6 flex items-center gap-4">
        <div className="grid size-12 place-items-center border border-[#E9E9EA] bg-white text-[#8D8E91]">
          <Building2 size={20} />
        </div>
        <div>
          <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">
            {user.businessName ?? user.name}
          </h1>
          <p className="text-sm text-[#8D8E91]">Delivery company overview</p>
        </div>
      </div>

      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-12 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading…
        </div>
      ) : (
        <>
          {/* Stats */}
          <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Active riders"   value={stats?.activeRiders    ?? 0} sub="Approved" />
            <StatCard label="Pending review"  value={stats?.pendingRiders   ?? 0} sub="Riders" accent={!!stats?.pendingRiders} />
            <StatCard label="In progress"     value={stats?.inProgress      ?? 0} sub="Active deliveries" />
            <StatCard label="Delivered today" value={stats?.deliveredToday  ?? 0} sub="Completed today" />
          </div>

          {/* Charts — only when there is data */}
          {hasData ? (
            <>
              {/* Row 1 — area chart + donut */}
              <div className="mb-5 grid gap-5 lg:grid-cols-[1fr_260px]">
                <CompanyDeliveriesChart data={daily} />
                <CompanyStatusDonut
                  stats={{
                    totalDeliveries: stats?.totalDeliveries ?? 0,
                    inProgress:      stats?.inProgress      ?? 0,
                    deliveredToday:  stats?.deliveredToday  ?? 0,
                    totalRiders:     stats?.totalRiders     ?? 0,
                  }}
                  total={(stats?.totalDeliveries ?? 0) + (stats?.inProgress ?? 0)}
                />
              </div>

              {/* Row 2 — rider performance bar chart */}
              {performance.length > 0 && (
                <div className="mb-6">
                  <RiderPerformanceChart data={performance} />
                </div>
              )}
            </>
          ) : (
            /* Empty analytics state */
            <div className="mb-6 flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-14 text-center">
              <ReceiptText size={24} className="mb-3 text-[#C9CACD]" />
              <p className="font-medium text-[#0B0B0D]">No delivery data yet</p>
              <p className="mt-1 max-w-xs text-sm text-[#8D8E91]">
                Charts and performance analytics will appear here once your riders start completing deliveries.
              </p>
              <Link href="/company/deliveries"
                className="mt-5 inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-5 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
                Assign your first job <ArrowRight size={13} />
              </Link>
            </div>
          )}

          {/* Quick links */}
          <div className="mb-6 grid gap-3 sm:grid-cols-3">
            {[
              { href: '/company/deliveries', icon: Package,     label: 'Available jobs',    sub: 'Assign jobs to your riders'               },
              { href: '/company/riders',     icon: Bike,        label: 'Manage riders',     sub: `${stats?.totalRiders ?? 0} in your fleet` },
              { href: '/company/deliveries', icon: ReceiptText, label: 'Active deliveries', sub: `${stats?.inProgress ?? 0} in progress`    },
            ].map(item => (
              <Link key={item.label} href={item.href}
                className="flex items-center justify-between border border-[#E9E9EA] bg-white px-5 py-4 hover:border-[#C9CACD] hover:bg-[#F9F9FA] transition">
                <div className="flex items-center gap-3">
                  <item.icon size={16} className="text-[#8D8E91]" />
                  <div>
                    <p className="text-sm font-medium text-[#0B0B0D]">{item.label}</p>
                    <p className="text-xs text-[#8D8E91]">{item.sub}</p>
                  </div>
                </div>
                <ArrowRight size={14} className="text-[#C9CACD]" />
              </Link>
            ))}
          </div>

          {/* Active deliveries feed */}
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-widest text-[#8D8E91]">
              Active deliveries
            </h2>
            <Link href="/company/deliveries"
              className="text-xs text-[#8D8E91] hover:text-[#0B0B0D] transition">
              View all →
            </Link>
          </div>

          {activeDeliveries.length === 0 ? (
            <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-12 text-center">
              <ReceiptText size={22} className="mb-3 text-[#C9CACD]" />
              <p className="text-sm font-medium text-[#0B0B0D]">No active deliveries</p>
              <p className="mt-1 text-sm text-[#8D8E91]">
                Assign available jobs to your riders from the Deliveries page.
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
                      <th className="px-4 py-3">Rider</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="hidden px-4 py-3 text-right md:table-cell">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E9EA]">
                    {activeDeliveries.slice(0, 10).map(o => {
                      const st = STATUS_CFG[o.status] ?? STATUS_CFG.pending
                      return (
                        <tr key={o.id} className="hover:bg-[#F9F9FA] transition-colors">
                          <td className="px-4 py-3 font-mono text-xs text-[#8D8E91]">
                            #{o.id.slice(0, 8).toUpperCase()}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#0B0B0D]">{o.customerName}</p>
                            <p className="text-xs text-[#8D8E91]">{o.customerPhone}</p>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              {o.riderPhoto ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img src={o.riderPhoto} alt="" className="size-6 border border-[#E9E9EA] object-cover" />
                              ) : (
                                <div className="grid size-6 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-[10px] font-bold text-[#8D8E91]">
                                  {o.riderName?.[0]?.toUpperCase() ?? '?'}
                                </div>
                              )}
                              <span className="text-sm text-[#0B0B0D]">{o.riderName ?? '—'}</span>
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
        </>
      )}
    </DashboardShell>
  )
}
