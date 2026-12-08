'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bike, CheckCircle2, Clock, MapPin, Package, ReceiptText, X } from 'lucide-react'

import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageLoader } from '@/components/auth/page-loader'
import { useRequireRole } from '@/components/auth/guards'
import { COMPANY_NAV } from '@/components/company/company-nav'
import {
  getAvailableJobs,
  getCompanyDeliveries,
  getCompanyRiders,
  assignJobToRider,
} from '@/lib/company/actions'
import type { AvailableJob, CompanyDelivery } from '@/lib/company/actions'
import type { SafeUser } from '@/lib/auth/types'
import { cn } from '@/lib/utils'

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
  pending:   { dot: 'bg-amber-400',   label: 'Pending'      },
  assigned:  { dot: 'bg-blue-400',    label: 'Accepted'     },
  picked_up: { dot: 'bg-indigo-400',  label: 'On the way'   },
  delivered: { dot: 'bg-emerald-500', label: 'Delivered'    },
  cancelled: { dot: 'bg-[#C9CACD]',   label: 'Cancelled'    },
}

/* ------------------------------------------------------------------ */
/* Assign job modal                                                    */
/* ------------------------------------------------------------------ */

function AssignModal({
  job,
  riders,
  onAssign,
  onClose,
}: {
  job:      AvailableJob
  riders:   SafeUser[]
  onAssign: (orderId: string, riderId: string) => Promise<void>
  onClose:  () => void
}) {
  const [selectedRider, setSelectedRider] = useState<string>('')
  const [working, setWorking]             = useState(false)
  const [error,   setError]               = useState<string | null>(null)

  const activeRiders = riders.filter(r => r.riderStatus === 'approved')

  const handleAssign = async () => {
    if (!selectedRider) return
    setWorking(true)
    setError(null)
    try {
      await onAssign(job.id, selectedRider)
      onClose()
    } catch (e: any) {
      setError(e?.message ?? 'Something went wrong.')
    } finally {
      setWorking(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
      onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full max-w-md bg-white shadow-2xl" style={{ maxHeight: '90dvh' }}>
        <div className="flex justify-center pt-3 pb-1 sm:hidden">
          <div className="h-1 w-10 bg-[#E9E9EA]" />
        </div>

        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#E9E9EA] px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-[#0B0B0D]">Assign job to rider</h2>
            <p className="mt-0.5 text-xs text-[#8D8E91]">
              #{job.id.slice(0, 8).toUpperCase()} · {job.customerName}
            </p>
          </div>
          <button type="button" onClick={onClose}
            className="grid size-7 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <X size={16} />
          </button>
        </div>

        {/* Job summary */}
        <div className="border-b border-[#E9E9EA] px-5 py-4">
          <div className="flex flex-col gap-2 text-sm">
            {job.sellerPickupAddress && (
              <div className="flex items-start gap-2 text-[#8D8E91]">
                <span className="mt-0.5 shrink-0 text-xs font-bold uppercase text-[#C9CACD]">From</span>
                <span>{job.sellerPickupAddress}</span>
              </div>
            )}
            <div className="flex items-start gap-2 text-[#8D8E91]">
              <MapPin size={13} className="mt-0.5 shrink-0 text-[#C9CACD]" />
              <span>{job.deliveryAddress}</span>
            </div>
          </div>
        </div>

        {/* Rider selection */}
        <div className="overflow-y-auto px-5 py-4" style={{ maxHeight: 320 }}>
          {error && (
            <p className="mb-3 border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-600">{error}</p>
          )}
          {activeRiders.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#8D8E91]">
              No active riders available. Approve riders from the Riders page first.
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                Select a rider
              </p>
              {activeRiders.map(r => (
                <button key={r.id} type="button"
                  onClick={() => setSelectedRider(r.id)}
                  className={cn(
                    'flex items-center gap-3 border px-4 py-3 text-left transition',
                    selectedRider === r.id
                      ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                      : 'border-[#E9E9EA] bg-white text-[#0B0B0D] hover:border-[#C9CACD]',
                  )}>
                  {r.photoDataUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.photoDataUrl} alt="" className="size-9 shrink-0 border border-[#E9E9EA] object-cover" />
                  ) : (
                    <div className={cn(
                      'grid size-9 shrink-0 place-items-center border text-xs font-bold',
                      selectedRider === r.id
                        ? 'border-white/20 bg-white/10 text-white'
                        : 'border-[#E9E9EA] bg-[#F9F9FA] text-[#8D8E91]',
                    )}>
                      {r.name[0]?.toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="font-medium">{r.name}</p>
                    <p className={cn('text-xs', selectedRider === r.id ? 'text-white/60' : 'text-[#8D8E91]')}>
                      {r.vehicleType?.replace(/_/g, ' ') ?? 'No vehicle'} · {r.area ?? 'No area'}
                    </p>
                  </div>
                  {selectedRider === r.id && (
                    <CheckCircle2 size={16} className="ml-auto shrink-0 text-white" />
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[#E9E9EA] px-5 py-4">
          <button type="button" onClick={handleAssign}
            disabled={!selectedRider || working}
            className="flex w-full items-center justify-center gap-2 bg-[#0B0B0D] py-3 text-sm font-medium text-white hover:bg-[#3A3D44] disabled:opacity-50 transition">
            {working
              ? <span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" />
              : <Bike size={15} />
            }
            {working ? 'Assigning…' : 'Assign job'}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CompanyDeliveriesPage() {
  const { user, loading } = useRequireRole('delivery_company')

  const [available,   setAvailable]   = useState<AvailableJob[]>([])
  const [deliveries,  setDeliveries]  = useState<CompanyDelivery[]>([])
  const [riders,      setRiders]      = useState<SafeUser[]>([])
  const [fetching,    setFetching]    = useState(true)
  const [tab,         setTab]         = useState<'available' | 'active' | 'history'>('available')
  const [assigningJob, setAssigningJob] = useState<AvailableJob | null>(null)
  const [statusFilter, setStatusFilter] = useState<string>('all')

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    const [av, del, r] = await Promise.all([
      getAvailableJobs(),
      getCompanyDeliveries(uid),
      getCompanyRiders(uid),
    ])
    setAvailable(av)
    setDeliveries(del)
    setRiders(r)
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'delivery_company') return <PageLoader />

  const handleAssign = async (orderId: string, riderId: string) => {
    const res = await assignJobToRider(orderId, riderId, user.id)
    if (!res.ok) throw new Error(res.error)
    // Move job from available to active
    const job  = available.find(j => j.id === orderId)
    const rider = riders.find(r => r.id === riderId)
    if (job && rider) {
      setAvailable(prev => prev.filter(j => j.id !== orderId))
      setDeliveries(prev => [{
        ...job,
        riderId,
        riderName:  rider.name,
        riderPhone: rider.phone ?? null,
        riderPhoto: rider.photoDataUrl ?? null,
      }, ...prev])
      setTab('active')
    }
  }

  const activeDeliveries  = deliveries.filter(o => o.status === 'assigned' || o.status === 'picked_up')
  const historyDeliveries = deliveries.filter(o => o.status === 'delivered' || o.status === 'cancelled')

  const filteredHistory = statusFilter === 'all'
    ? historyDeliveries
    : historyDeliveries.filter(o => o.status === statusFilter)

  return (
    <DashboardShell user={user} navItems={COMPANY_NAV}>

      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">Deliveries</h1>
          <p className="mt-0.5 text-sm text-[#8D8E91]">
            Assign jobs to your riders and track active deliveries.
          </p>
        </div>
        <div className="flex items-center gap-4 text-sm text-[#8D8E91]">
          <span><span className="font-semibold text-[#0B0B0D]">{available.length}</span> available</span>
          <span><span className="font-semibold text-[#0B0B0D]">{activeDeliveries.length}</span> in progress</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-5 flex border-b border-[#E9E9EA]">
        {([
          { id: 'available', label: `Available jobs`, count: available.length },
          { id: 'active',    label: `Active`,         count: activeDeliveries.length },
          { id: 'history',   label: `History`,        count: historyDeliveries.length },
        ] as const).map(t => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)}
            className={cn(
              'flex items-center gap-2 px-5 py-3 text-xs font-semibold uppercase tracking-widest transition border-b-2 -mb-px',
              tab === t.id
                ? 'border-[#0B0B0D] text-[#0B0B0D]'
                : 'border-transparent text-[#C9CACD] hover:text-[#8D8E91]',
            )}>
            {t.label}
            {t.count > 0 && (
              <span className={cn(
                'grid min-w-[18px] place-items-center px-0.5 text-[10px] font-bold',
                tab === t.id ? 'bg-[#0B0B0D] text-white' : 'bg-[#F9F9FA] text-[#8D8E91]',
              )}>
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-12 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading…
        </div>
      ) : tab === 'available' ? (
        /* ---- Available jobs ---- */
        available.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-16 text-center">
            <Package size={24} className="mb-3 text-[#C9CACD]" />
            <p className="text-sm font-medium text-[#0B0B0D]">No available jobs</p>
            <p className="mt-1 text-sm text-[#8D8E91]">
              Jobs appear here when sellers accept orders and no rider has claimed them yet.
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {available.map(job => (
              <div key={job.id} className="border border-[#E9E9EA] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-[#C9CACD]">
                        #{job.id.slice(0, 8).toUpperCase()}
                      </span>
                      {job.sellerName && (
                        <span className="text-xs font-semibold text-[#8D8E91]">{job.sellerName}</span>
                      )}
                    </div>
                    <p className="mt-1 font-semibold text-[#0B0B0D]">{job.customerName}</p>
                    <p className="mt-0.5 text-sm text-[#8D8E91]">{job.customerPhone}</p>
                  </div>
                  <span className="shrink-0 text-xs text-[#C9CACD]">{fmtDateTime(job.createdAt)}</span>
                </div>

                {job.sellerPickupAddress && (
                  <div className="mt-3 flex items-start gap-2 border border-[#E9E9EA] bg-[#F9F9FA] px-3 py-2.5">
                    <span className="mt-0.5 shrink-0 text-xs font-bold uppercase text-[#C9CACD]">Collect</span>
                    <p className="text-xs text-[#8D8E91]">{job.sellerPickupAddress}</p>
                  </div>
                )}

                <div className="mt-2 flex items-start gap-2 border border-[#E9E9EA] bg-[#F9F9FA] px-3 py-2.5">
                  <MapPin size={12} className="mt-0.5 shrink-0 text-[#C9CACD]" />
                  <p className="text-xs text-[#8D8E91]">{job.deliveryAddress}</p>
                </div>

                <button type="button" onClick={() => setAssigningJob(job)}
                  className="mt-4 flex w-full items-center justify-center gap-2 bg-[#0B0B0D] py-2.5 text-sm font-medium text-white hover:bg-[#3A3D44] transition">
                  <Bike size={14} /> Assign to rider
                </button>
              </div>
            ))}
          </div>
        )

      ) : tab === 'active' ? (
        /* ---- Active deliveries ---- */
        activeDeliveries.length === 0 ? (
          <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-16 text-center">
            <ReceiptText size={24} className="mb-3 text-[#C9CACD]" />
            <p className="text-sm font-medium text-[#0B0B0D]">No active deliveries</p>
            <p className="mt-1 text-sm text-[#8D8E91]">Assign a job from the Available tab to get started.</p>
          </div>
        ) : (
          <div className="overflow-hidden border border-[#E9E9EA] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead>
                  <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="hidden px-4 py-3 md:table-cell">Destination</th>
                    <th className="px-4 py-3">Rider</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="hidden px-4 py-3 text-right lg:table-cell">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9E9EA]">
                  {activeDeliveries.map(o => {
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
                        <td className="hidden max-w-[180px] px-4 py-3 text-sm text-[#8D8E91] md:table-cell">
                          <div className="flex items-center gap-1">
                            <MapPin size={11} className="shrink-0 text-[#C9CACD]" />
                            <span className="truncate">{o.deliveryAddress}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            {o.riderPhoto ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={o.riderPhoto} alt="" className="size-7 shrink-0 border border-[#E9E9EA] object-cover" />
                            ) : (
                              <div className="grid size-7 shrink-0 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-[10px] font-bold text-[#8D8E91]">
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
                        <td className="hidden px-4 py-3 text-right text-xs text-[#C9CACD] lg:table-cell">
                          <div className="flex items-center justify-end gap-1">
                            <Clock size={11} /> {fmtDateTime(o.createdAt)}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )

      ) : (
        /* ---- History ---- */
        <>
          <div className="mb-4 flex flex-wrap gap-1.5">
            {[
              { value: 'all',       label: 'All'       },
              { value: 'delivered', label: 'Delivered' },
              { value: 'cancelled', label: 'Cancelled' },
            ].map(f => (
              <button key={f.value} type="button" onClick={() => setStatusFilter(f.value)}
                className={cn(
                  'border px-3 py-1.5 text-xs font-medium transition',
                  statusFilter === f.value
                    ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                    : 'border-[#E9E9EA] bg-white text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D]',
                )}>
                {f.label}
              </button>
            ))}
          </div>
          {filteredHistory.length === 0 ? (
            <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-16 text-center">
              <ReceiptText size={24} className="mb-3 text-[#C9CACD]" />
              <p className="text-sm font-medium text-[#0B0B0D]">No delivery history yet</p>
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
                      <th className="hidden px-4 py-3 text-right md:table-cell">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9E9EA]">
                    {filteredHistory.map(o => {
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
                          <td className="px-4 py-3 text-sm text-[#8D8E91]">{o.riderName ?? '—'}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <span className={`size-2 rounded-full ${st.dot}`} />
                              <span className="text-xs text-[#8D8E91]">{st.label}</span>
                            </div>
                          </td>
                          <td className="hidden px-4 py-3 text-right text-xs text-[#C9CACD] md:table-cell">
                            {fmtDateTime(o.updatedAt)}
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

      {/* Assign modal */}
      {assigningJob && (
        <AssignModal
          job={assigningJob}
          riders={riders}
          onAssign={handleAssign}
          onClose={() => setAssigningJob(null)}
        />
      )}
    </DashboardShell>
  )
}
