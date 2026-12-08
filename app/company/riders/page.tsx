'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bike, CheckCircle2, Copy, ShieldOff, UserX } from 'lucide-react'

import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageLoader } from '@/components/auth/page-loader'
import { useRequireRole } from '@/components/auth/guards'
import { COMPANY_NAV } from '@/components/company/company-nav'
import {
  getCompanyRiders,
  companySetRiderStatus,
  removeRiderFromCompany,
} from '@/lib/company/actions'
import type { SafeUser } from '@/lib/auth/types'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

const STATUS_CFG: Record<string, { label: string; classes: string }> = {
  pending:   { label: 'Pending review', classes: 'border-amber-200   bg-amber-50   text-amber-700'   },
  approved:  { label: 'Active',         classes: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  suspended: { label: 'Suspended',      classes: 'border-red-200     bg-red-50     text-red-700'     },
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function CompanyRidersPage() {
  const { user, loading } = useRequireRole('delivery_company')

  const [riders,   setRiders]   = useState<SafeUser[]>([])
  const [fetching, setFetching] = useState(true)
  const [filter,   setFilter]   = useState<string>('all')
  const [copied,   setCopied]   = useState(false)

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    setRiders(await getCompanyRiders(uid))
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'delivery_company') return <PageLoader />

  /* Company code — first 8 chars of company user ID */
  const companyCode = user.id.slice(0, 8).toUpperCase()

  const copyCode = () => {
    navigator.clipboard.writeText(companyCode)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleStatus = async (riderId: string, status: 'approved' | 'suspended' | 'pending') => {
    await companySetRiderStatus(riderId, user.id, status)
    setRiders(prev => prev.map(r => r.id === riderId ? { ...r, riderStatus: status } : r))
  }

  const handleRemove = async (riderId: string) => {
    if (!confirm('Remove this rider from your company? They will become an independent rider.')) return
    await removeRiderFromCompany(riderId, user.id)
    setRiders(prev => prev.filter(r => r.id !== riderId))
  }

  const counts = riders.reduce<Record<string, number>>((acc, r) => {
    const s = r.riderStatus ?? 'pending'
    acc[s] = (acc[s] ?? 0) + 1
    return acc
  }, {})

  const filtered = filter === 'all' ? riders : riders.filter(r => (r.riderStatus ?? 'pending') === filter)

  return (
    <DashboardShell user={user} navItems={COMPANY_NAV}>

      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">Riders</h1>
        <p className="mt-0.5 text-sm text-[#8D8E91]">Manage your rider fleet.</p>
      </div>

      {/* Company invite code */}
      <div className="mb-6 border border-[#E9E9EA] bg-[#0B0B0D]">
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
              Company code
            </p>
            <p className="mt-1.5 font-mono text-2xl font-medium tracking-widest text-white">
              {companyCode}
            </p>
            <p className="mt-1 text-xs text-[#3A3D44]">
              Share this code with riders so they can join your company during registration.
            </p>
          </div>
          <button onClick={copyCode}
            className="inline-flex shrink-0 items-center gap-2 border border-[#3A3D44] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-[#C9CACD] hover:border-white hover:text-white transition">
            <Copy size={13} /> {copied ? 'Copied!' : 'Copy code'}
          </button>
        </div>
      </div>

      {/* Filter tabs */}
      <div className="mb-5 flex flex-wrap gap-1.5">
        {[
          { value: 'all',       label: 'All',       count: riders.length          },
          { value: 'pending',   label: 'Pending',   count: counts['pending']   ?? 0 },
          { value: 'approved',  label: 'Active',    count: counts['approved']  ?? 0 },
          { value: 'suspended', label: 'Suspended', count: counts['suspended'] ?? 0 },
        ].map(f => (
          <button key={f.value} type="button" onClick={() => setFilter(f.value)}
            className={cn(
              'inline-flex items-center gap-2 border px-3 py-1.5 text-xs font-medium transition',
              filter === f.value
                ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                : 'border-[#E9E9EA] bg-white text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D]',
            )}>
            {f.label}
            {f.count > 0 && (
              <span className={cn('grid min-w-[18px] place-items-center px-0.5 text-[10px] font-bold',
                filter === f.value ? 'bg-white/20' : 'bg-[#F9F9FA]')}>
                {f.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Table */}
      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-12 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading riders…
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-16 text-center">
          <Bike size={24} className="mb-3 text-[#C9CACD]" />
          <p className="text-sm font-medium text-[#0B0B0D]">No riders yet</p>
          <p className="mt-1 max-w-xs text-sm text-[#8D8E91]">
            Share your company code <span className="font-mono font-semibold text-[#0B0B0D]">{companyCode}</span> with riders.
            They enter it when signing up to join your fleet.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden border border-[#E9E9EA] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm">
              <thead>
                <tr className="border-b border-[#E9E9EA] text-left text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                  <th className="px-4 py-3">Rider</th>
                  <th className="hidden px-4 py-3 md:table-cell">Vehicle</th>
                  <th className="hidden px-4 py-3 md:table-cell">Area</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                  <th className="hidden px-4 py-3 text-right lg:table-cell">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9E9EA]">
                {filtered.map(r => {
                  const s   = r.riderStatus ?? 'pending'
                  const cfg = STATUS_CFG[s]
                  return (
                    <tr key={r.id} className="hover:bg-[#F9F9FA] transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {r.photoDataUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={r.photoDataUrl} alt="" className="size-9 shrink-0 border border-[#E9E9EA] object-cover" />
                          ) : (
                            <div className="grid size-9 shrink-0 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-xs font-bold text-[#8D8E91]">
                              {r.name[0]?.toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-medium text-[#0B0B0D]">{r.name}</p>
                            <p className="text-xs text-[#8D8E91]">{r.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-4 py-3 text-sm capitalize text-[#8D8E91] md:table-cell">
                        {r.vehicleType?.replace(/_/g, ' ') ?? '—'}
                        {r.plateNumber && <span className="ml-1 text-xs text-[#C9CACD]">· {r.plateNumber}</span>}
                      </td>
                      <td className="hidden px-4 py-3 text-sm text-[#8D8E91] md:table-cell">
                        {r.area ?? '—'}
                      </td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center border px-2.5 py-1 text-xs font-medium', cfg.classes)}>
                          {cfg.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-1.5">
                          {s !== 'approved' && (
                            <button onClick={() => handleStatus(r.id, 'approved')}
                              className="inline-flex items-center gap-1 border border-[#E9E9EA] px-2.5 py-1.5 text-xs font-medium text-[#0B0B0D] hover:bg-[#0B0B0D] hover:text-white transition">
                              <CheckCircle2 size={11} /> Approve
                            </button>
                          )}
                          {s !== 'suspended' && (
                            <button onClick={() => handleStatus(r.id, 'suspended')}
                              className="inline-flex items-center gap-1 border border-red-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 transition">
                              <ShieldOff size={11} /> Suspend
                            </button>
                          )}
                          {s === 'suspended' && (
                            <button onClick={() => handleRemove(r.id)}
                              className="inline-flex items-center gap-1 border border-[#E9E9EA] px-2.5 py-1.5 text-xs font-medium text-[#8D8E91] hover:border-red-200 hover:text-red-500 transition">
                              <UserX size={11} /> Remove
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="hidden px-4 py-3 text-right text-xs text-[#C9CACD] lg:table-cell">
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
    </DashboardShell>
  )
}
