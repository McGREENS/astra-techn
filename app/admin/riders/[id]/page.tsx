'use client'

import { useCallback, useEffect, useState } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {
  ArrowLeft, Bike, Calendar, CheckCircle2,
  FileText, Mail, MapPin, Phone,
  ShieldOff, User,
} from 'lucide-react'

import { useRequireAdmin } from '@/components/auth/guards'
import { PageLoader } from '@/components/auth/page-loader'
import { AdminShell } from '@/components/admin/admin-shell'
import { getRiderById, adminSetRiderStatus } from '@/lib/admin/actions'
import type { SafeUser } from '@/lib/auth/types'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmtDate(d: Date | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-US', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/* ------------------------------------------------------------------ */
/* Sub-components                                                      */
/* ------------------------------------------------------------------ */

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-[#E9E9EA] py-3 last:border-0">
      <span className="shrink-0 text-xs font-semibold uppercase tracking-widest text-[#C9CACD]">
        {label}
      </span>
      <span className="text-right text-sm text-[#0B0B0D]">{value || '—'}</span>
    </div>
  )
}

function DocImage({ label, url }: { label: string; url: string }) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">{label}</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt={label}
        className="w-full border border-[#E9E9EA] object-cover"
        style={{ maxHeight: 260 }} />
    </div>
  )
}

function SectionCard({ title, icon: Icon, children }: {
  title: string
  icon: React.ElementType
  children: React.ReactNode
}) {
  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="flex items-center gap-2 border-b border-[#E9E9EA] px-5 py-4">
        <Icon size={15} className="text-[#8D8E91]" />
        <h2 className="text-sm font-semibold text-[#0B0B0D]">{title}</h2>
      </div>
      <div className="px-5 py-4">{children}</div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Status badge                                                        */
/* ------------------------------------------------------------------ */

const STATUS_CFG = {
  pending:   { label: 'Pending review', classes: 'border-amber-200  bg-amber-50  text-amber-700'  },
  approved:  { label: 'Active',         classes: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  suspended: { label: 'Suspended',      classes: 'border-red-200    bg-red-50    text-red-700'    },
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function RiderDetailPage() {
  const { user, loading } = useRequireAdmin()
  const params            = useParams()
  const router            = useRouter()
  const riderId           = params.id as string

  const [rider,    setRider]    = useState<SafeUser | null>(null)
  const [fetching, setFetching] = useState(true)
  const [working,  setWorking]  = useState(false)

  const load = useCallback(async () => {
    setFetching(true)
    setRider(await getRiderById(riderId))
    setFetching(false)
  }, [riderId])

  useEffect(() => { if (user) load() }, [user, load])

  if (loading || !user || user.role !== 'admin') return <PageLoader />

  if (fetching) {
    return (
      <AdminShell user={user}>
        <div className="flex items-center gap-3 py-16 text-sm text-[#8D8E91]">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E9E9EA] border-t-[#0B0B0D]" />
          Loading rider…
        </div>
      </AdminShell>
    )
  }

  if (!rider) {
    return (
      <AdminShell user={user}>
        <div className="py-16 text-center">
          <p className="font-medium text-[#0B0B0D]">Rider not found</p>
          <button onClick={() => router.push('/admin/riders')}
            className="mt-4 inline-flex items-center gap-2 text-sm text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <ArrowLeft size={14} /> Back to riders
          </button>
        </div>
      </AdminShell>
    )
  }

  const status    = rider.riderStatus ?? 'pending'
  const statusCfg = STATUS_CFG[status]
  const motorised = rider.vehicleType !== 'bicycle'

  const docs: { label: string; url: string | null | undefined }[] = [
    { label: 'ID card — front',          url: rider.idFrontDataUrl        },
    { label: 'ID card — back',           url: rider.idBackDataUrl         },
    { label: 'Driving licence — front',  url: rider.licenceFrontDataUrl   },
    { label: 'Driving licence — back',   url: rider.licenceBackDataUrl    },
    { label: 'Vehicle photo',            url: rider.vehiclePhotoDataUrl   },
    { label: 'Registration document',    url: rider.vehicleRegDocDataUrl  },
    { label: 'Roadworthiness certificate', url: rider.roadworthinessDataUrl },
    { label: 'Insurance document',       url: rider.insuranceDataUrl      },
  ].filter(d => d.url)

  const setStatus = async (s: 'approved' | 'suspended' | 'pending') => {
    setWorking(true)
    await adminSetRiderStatus(rider.id, s)
    setRider(prev => prev ? { ...prev, riderStatus: s } : prev)
    setWorking(false)
  }

  return (
    <AdminShell user={user}>

      {/* Back + header */}
      <div className="mb-6">
        <button onClick={() => router.push('/admin/riders')}
          className="mb-4 inline-flex items-center gap-1.5 text-xs font-medium text-[#8D8E91] hover:text-[#0B0B0D] transition">
          <ArrowLeft size={13} /> All riders
        </button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-center gap-4">
            {rider.photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={rider.photoDataUrl} alt={rider.name}
                className="size-16 shrink-0 border border-[#E9E9EA] object-cover" />
            ) : (
              <div className="grid size-16 shrink-0 place-items-center border border-[#E9E9EA] bg-[#F9F9FA] text-[#C9CACD]">
                <User size={24} />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">{rider.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-3">
                <span className={`inline-flex items-center border px-2.5 py-1 text-xs font-medium ${statusCfg.classes}`}>
                  {statusCfg.label}
                </span>
                <span className="text-xs text-[#8D8E91]">Joined {fmtDate(rider.createdAt)}</span>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex shrink-0 gap-2">
            {status !== 'approved' && (
              <button onClick={() => setStatus('approved')} disabled={working}
                className="inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] disabled:opacity-50 transition">
                <CheckCircle2 size={13} />
                {status === 'suspended' ? 'Reinstate' : 'Approve'}
              </button>
            )}
            {status !== 'suspended' && (
              <button onClick={() => setStatus('suspended')} disabled={working}
                className="inline-flex items-center gap-2 border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-red-600 hover:bg-red-100 disabled:opacity-50 transition">
                <ShieldOff size={13} /> Suspend
              </button>
            )}
            {status === 'approved' && (
              <button onClick={() => setStatus('pending')} disabled={working}
                className="inline-flex items-center gap-2 border border-[#E9E9EA] px-4 py-2.5 text-xs font-medium uppercase tracking-widest text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D] disabled:opacity-50 transition">
                Reset to pending
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Content grid */}
      <div className="grid gap-5 lg:grid-cols-[1fr_300px]">

        {/* Left column — info + documents */}
        <div className="flex flex-col gap-5">

          {/* Personal info */}
          <SectionCard title="Personal information" icon={User}>
            <InfoRow label="Full name"   value={rider.name} />
            <InfoRow label="Email"       value={rider.email} />
            <InfoRow label="Phone"       value={rider.phone ?? ''} />
            <InfoRow label="National ID" value={rider.nationalId ?? ''} />
            <InfoRow label="Area"        value={rider.area ?? ''} />
          </SectionCard>

          {/* Vehicle */}
          <SectionCard title="Vehicle" icon={Bike}>
            <InfoRow label="Type"                value={(rider.vehicleType ?? '').replace(/_/g, ' ')} />
            <InfoRow label="Plate number"        value={rider.plateNumber ?? ''} />
            <InfoRow label="Registration number" value={rider.vehicleRegistrationNumber ?? ''} />
          </SectionCard>

          {/* Licence — only for motorised */}
          {motorised && (
            <SectionCard title="Driving licence" icon={FileText}>
              <InfoRow label="Licence number" value={rider.licenceNumber ?? ''} />
              <InfoRow label="Class"          value={rider.licenceClass  ?? ''} />
              <InfoRow label="Date issued"    value={rider.licenceIssueDate  ?? ''} />
              <InfoRow label="Expiry date"    value={rider.licenceExpiryDate ?? ''} />
            </SectionCard>
          )}

          {/* Documents — in left column so they fill the space */}
          {docs.length > 0 && (
            <div className="border border-[#E9E9EA] bg-white">
              <div className="flex items-center gap-2 border-b border-[#E9E9EA] px-5 py-4">
                <FileText size={15} className="text-[#8D8E91]" />
                <h2 className="text-sm font-semibold text-[#0B0B0D]">Documents</h2>
                <span className="ml-auto text-xs text-[#C9CACD]">{docs.length} uploaded</span>
              </div>
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                {docs.map(d => (
                  <DocImage key={d.label} label={d.label} url={d.url!} />
                ))}
              </div>
            </div>
          )}

          {docs.length === 0 && (
            <div className="flex flex-col items-center justify-center border border-dashed border-[#E9E9EA] bg-white px-6 py-12 text-center">
              <FileText size={22} className="mb-3 text-[#C9CACD]" />
              <p className="text-sm text-[#8D8E91]">No documents uploaded yet.</p>
            </div>
          )}
        </div>

        {/* Right column — contact + timeline */}
        <div className="flex flex-col gap-5">

          {/* Contact shortcuts */}
          <div className="border border-[#E9E9EA] bg-white px-5 py-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
              Contact
            </h2>
            <div className="flex flex-col gap-2">
              <a href={`mailto:${rider.email}`}
                className="flex items-center gap-3 border border-[#E9E9EA] px-4 py-3 text-sm text-[#0B0B0D] hover:bg-[#F9F9FA] transition">
                <Mail size={14} className="shrink-0 text-[#8D8E91]" />
                {rider.email}
              </a>
              {rider.phone && (
                <a href={`tel:${rider.phone}`}
                  className="flex items-center gap-3 border border-[#E9E9EA] px-4 py-3 text-sm text-[#0B0B0D] hover:bg-[#F9F9FA] transition">
                  <Phone size={14} className="shrink-0 text-[#8D8E91]" />
                  {rider.phone}
                </a>
              )}
              {rider.area && (
                <div className="flex items-center gap-3 border border-[#E9E9EA] px-4 py-3 text-sm text-[#0B0B0D]">
                  <MapPin size={14} className="shrink-0 text-[#8D8E91]" />
                  {rider.area}
                </div>
              )}
            </div>
          </div>

          {/* Timeline */}
          <div className="border border-[#E9E9EA] bg-white px-5 py-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
              Timeline
            </h2>
            <div className="flex items-center gap-3 text-sm text-[#0B0B0D]">
              <Calendar size={14} className="shrink-0 text-[#C9CACD]" />
              Registered on {fmtDate(rider.createdAt)}
            </div>
          </div>
        </div>
      </div>
    </AdminShell>
  )
}
