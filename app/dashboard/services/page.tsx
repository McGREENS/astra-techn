'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Briefcase, LayoutDashboard, Link2, Package,
  Pencil, Plus, Settings, ToggleLeft, ToggleRight, Trash2,
} from 'lucide-react'

import { useRequireRole } from '@/components/auth/guards'
import { PageLoader } from '@/components/auth/page-loader'
import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { ServiceForm } from '@/components/dashboard/service-form'
import {
  getSellerServices,
  deleteService,
  toggleServiceAvailability,
} from '@/lib/services/actions'
import { fmtServicePrice, parseInclusions, DELIVERY_TYPE_LABELS } from '@/lib/services/constants'
import type { Service } from '@/lib/services/actions'
import type { NavItem } from '@/components/dashboard/sidebar'

const SELLER_NAV: NavItem[] = [
  { label: 'Dashboard',  href: '/dashboard',          icon: LayoutDashboard, exact: true },
  { label: 'Products',   href: '/dashboard/products', icon: Package },
  { label: 'Services',   href: '/dashboard/services', icon: Briefcase },
  { label: 'Order link', href: '/dashboard/link',     icon: Link2 },
  { label: 'Settings',   href: '/dashboard/settings', icon: Settings },
]

const DELIVERY_LABELS = DELIVERY_TYPE_LABELS

export default function ServicesPage() {
  const { user, loading } = useRequireRole('seller')

  const [items, setItems]       = useState<Service[]>([])
  const [fetching, setFetching] = useState(true)
  const [editing, setEditing]   = useState<Service | 'new' | null>(null)

  const load = useCallback(async (uid: string) => {
    setFetching(true)
    setItems(await getSellerServices(uid))
    setFetching(false)
  }, [])

  useEffect(() => { if (user) load(user.id) }, [user, load])

  if (loading || !user || user.role !== 'seller') return <PageLoader />

  const handleDone = (s: Service) => {
    setItems(prev => {
      const idx = prev.findIndex(x => x.id === s.id)
      return idx >= 0 ? prev.map(x => x.id === s.id ? s : x) : [s, ...prev]
    })
    setEditing(null)
  }

  const handleDelete = async (s: Service) => {
    if (!confirm(`Delete "${s.name}"? This cannot be undone.`)) return
    const res = await deleteService(s.id, user.id)
    if (res.ok) setItems(prev => prev.filter(x => x.id !== s.id))
  }

  const handleToggle = async (s: Service) => {
    const res = await toggleServiceAvailability(s.id, user.id, !s.available)
    if (res.ok) setItems(prev => prev.map(x => x.id === s.id ? { ...x, available: !x.available } : x))
  }

  return (
    <DashboardShell user={user} navItems={SELLER_NAV}>

      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">Services</h1>
          <p className="mt-0.5 text-sm text-[#8D8E91]">
            Offer your skills and expertise. Customers can book directly from your store.
          </p>
        </div>
        <button onClick={() => setEditing('new')}
          className="inline-flex shrink-0 items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
          <Plus size={14} /> Add service
        </button>
      </div>

      {fetching ? (
        <div className="flex items-center gap-3 border border-[#E9E9EA] bg-white px-6 py-10 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading services…
        </div>
      ) : items.length === 0 ? (
        <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-20 text-center">
          <div className="mb-4 grid size-12 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-[#C9CACD]">
            <Briefcase size={22} />
          </div>
          <p className="font-medium text-[#0B0B0D]">No services yet</p>
          <p className="mt-1 text-sm text-[#8D8E91]">
            Add your first service so customers can book you directly.
          </p>
          <button onClick={() => setEditing('new')}
            className="mt-5 inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-5 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
            <Plus size={14} /> Add first service
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(s => {
            const inclusions = parseInclusions(s.inclusions)
            return (
              <div key={s.id}
                className={`flex flex-col border bg-white ${s.available ? 'border-[#E9E9EA]' : 'border-[#E9E9EA] opacity-60'}`}>

                {/* Image or category banner */}
                <div className="relative h-40 w-full overflow-hidden bg-[#F9F9FA]">
                  {s.imageDataUrl
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={s.imageDataUrl} alt={s.name} className="h-full w-full object-cover" />
                    : (
                      <div className="flex h-full flex-col items-center justify-center gap-2 text-[#C9CACD]">
                        <Briefcase size={28} />
                        <span className="text-xs text-[#C9CACD]">{s.category}</span>
                      </div>
                    )
                  }
                  {/* Status + delivery badge */}
                  <div className="absolute left-2 right-2 top-2 flex items-center justify-between gap-2">
                    <span className="border border-[#E9E9EA] bg-white px-2 py-0.5 text-[10px] font-medium text-[#8D8E91]">
                      {DELIVERY_LABELS[s.deliveryType] ?? s.deliveryType}
                    </span>
                    <span className={`border px-2 py-0.5 text-[10px] font-medium uppercase tracking-widest ${
                      s.available
                        ? 'border-[#3A3D44] bg-[#0B0B0D] text-white'
                        : 'border-[#E9E9EA] bg-white text-[#8D8E91]'
                    }`}>
                      {s.available ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                </div>

                {/* Info */}
                <div className="flex flex-1 flex-col gap-2 px-4 py-3">
                  <div>
                    <p className="font-medium text-[#0B0B0D] leading-snug">{s.name}</p>
                    <p className="mt-0.5 text-xs text-[#8D8E91]">{s.category}</p>
                  </div>
                  {s.description && (
                    <p className="text-xs text-[#8D8E91] line-clamp-2">{s.description}</p>
                  )}

                  {/* Inclusions preview */}
                  {inclusions.length > 0 && (
                    <div className="flex flex-col gap-0.5">
                      {inclusions.slice(0, 2).map((item, i) => (
                        <p key={i} className="flex items-center gap-1.5 text-xs text-[#8D8E91]">
                          <span className="size-1 shrink-0 rounded-full bg-[#C9CACD]" />
                          {item}
                        </p>
                      ))}
                      {inclusions.length > 2 && (
                        <p className="text-xs text-[#C9CACD]">+{inclusions.length - 2} more</p>
                      )}
                    </div>
                  )}

                  <div className="mt-auto flex items-center justify-between pt-2">
                    <p className="text-sm font-medium text-[#0B0B0D]">{fmtServicePrice(s)}</p>
                    {s.estimatedDuration && (
                      <p className="text-xs text-[#C9CACD]">{s.estimatedDuration}</p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1 border-t border-[#E9E9EA] px-3 py-2">
                  <button onClick={() => setEditing(s)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#8D8E91] hover:text-[#0B0B0D] transition">
                    <Pencil size={13} /> Edit
                  </button>
                  <button onClick={() => handleToggle(s)}
                    className="flex items-center gap-1.5 px-3 py-2 text-xs text-[#8D8E91] hover:text-[#0B0B0D] transition">
                    {s.available
                      ? <><ToggleRight size={14} className="text-[#0B0B0D]" /> Hide</>
                      : <><ToggleLeft size={14} /> Show</>
                    }
                  </button>
                  <button onClick={() => handleDelete(s)}
                    className="ml-auto flex items-center gap-1.5 px-3 py-2 text-xs text-[#C9CACD] hover:text-red-500 transition">
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {editing !== null && (
        <ServiceForm
          sellerId={user.id}
          service={editing === 'new' ? undefined : editing}
          onDone={handleDone}
          onClose={() => setEditing(null)}
        />
      )}
    </DashboardShell>
  )
}
