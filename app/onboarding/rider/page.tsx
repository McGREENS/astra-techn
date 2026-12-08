'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { z } from 'zod'
import {
  ArrowLeft, ArrowRight, Camera, CheckCircle2,
  ImagePlus, Upload, User,
} from 'lucide-react'

import { AuthLayout } from '@/components/auth/auth-layout'
import { Field } from '@/components/auth/field'
import { useAuth } from '@/components/auth/auth-provider'
import { useRequireRole } from '@/components/auth/guards'
import { PageLoader } from '@/components/auth/page-loader'
import { SubmitButton } from '@/components/auth/submit-button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { LogOut } from 'lucide-react'
import { completeRiderOnboarding } from '@/lib/auth/actions'
import { joinCompany } from '@/lib/company/actions'
import { fileToResizedDataUrl } from '@/lib/image'

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const AREAS = [
  'Ahafo',
  'Ashanti',
  'Bono',
  'Bono East',
  'Central',
  'Eastern',
  'Greater Accra',
  'North East',
  'Northern',
  'Oti',
  'Savannah',
  'Upper East',
  'Upper West',
  'Volta',
  'Western',
  'Western North',
] as const

export const VEHICLE_TYPES = [
  { value: 'bicycle',       label: 'Bicycle',          wheels: 2, motorised: false },
  { value: 'motorcycle',    label: 'Motorcycle',        wheels: 2, motorised: true  },
  { value: 'tricycle',      label: 'Tricycle',          wheels: 3, motorised: true  },
  { value: 'compact_car',   label: 'Compact Car',       wheels: 4, motorised: true  },
  { value: 'minivan',       label: 'Mini Van',          wheels: 4, motorised: true  },
  { value: 'mini_pickup',   label: 'Mini Pick-up',      wheels: 4, motorised: true  },
  { value: 'midsize_van',   label: 'Mid-Size Van',      wheels: 4, motorised: true  },
  { value: 'midsize_pickup',label: 'Mid-Size Pick-up',  wheels: 4, motorised: true  },
] as const

type VehicleValue = typeof VEHICLE_TYPES[number]['value']

function isMotorised(v: VehicleValue | ''): boolean {
  return VEHICLE_TYPES.find(t => t.value === v)?.motorised ?? false
}

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface FormData {
  // Step 0 — personal
  area:          string
  photoDataUrl:  string | null
  companyCode:   string   // optional — joins a delivery company if provided

  // Step 2 — identity
  nationalId:     string
  idFrontDataUrl: string | null
  idBackDataUrl:  string | null

  // Step 3 — vehicle
  vehicleType:   VehicleValue | ''

  // Step 4 — licence + vehicle docs
  licenceNumber:       string
  licenceClass:        string
  licenceIssueDate:    string
  licenceExpiryDate:   string
  licenceFrontDataUrl: string | null
  licenceBackDataUrl:  string | null
  plateNumber:                string
  vehicleRegistrationNumber:  string
  vehiclePhotoDataUrl:        string | null
  vehicleRegDocDataUrl:       string | null
  roadworthinessDataUrl:      string | null
  insuranceDataUrl:           string | null
}

/* ------------------------------------------------------------------ */
/* Shared photo upload widget                                          */
/* ------------------------------------------------------------------ */

function PhotoUpload({
  label,
  value,
  onChange,
  hint,
  required = true,
}: {
  label:     string
  value:     string | null
  onChange:  (url: string | null) => void
  hint?:     string
  required?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState<string | null>(null)

  const handle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setErr(null)
    try { onChange(await fileToResizedDataUrl(file, 800)) }
    catch { setErr('Could not read that image. Try another.') }
    e.target.value = ''
  }

  return (
    <div className="grid gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-[#0B0B0D]">{label}</span>
        {!required && <span className="text-xs text-[#8D8E91]">Optional</span>}
      </div>
      <button type="button" onClick={() => ref.current?.click()}
        className="group relative flex h-32 w-full items-center justify-center border border-dashed border-[#C9CACD] bg-[#F9F9FA] overflow-hidden hover:border-[#8D8E91] transition">
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="h-full w-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-[#C9CACD] group-hover:text-[#8D8E91] transition">
            <ImagePlus size={24} />
            <span className="text-xs font-medium uppercase tracking-widest">Upload</span>
          </div>
        )}
        {value && (
          <span className="absolute bottom-2 right-2 grid size-7 place-items-center bg-[#0B0B0D] text-white">
            <Camera size={13} />
          </span>
        )}
      </button>
      {hint && <p className="text-xs text-[#8D8E91]">{hint}</p>}
      {err   && <p className="text-xs text-red-500">{err}</p>}
      <input ref={ref} type="file" accept="image/*" className="sr-only" onChange={handle} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Step indicator                                                      */
/* ------------------------------------------------------------------ */

const STEPS = ['Personal', 'Identity', 'Vehicle', 'Documents']

function Steps({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((label, i) => {
        const done   = i < current
        const active = i === current
        return (
          <li key={label} className="flex items-center gap-2">
            <span className={[
              'grid size-6 shrink-0 place-items-center text-xs font-medium transition',
              done   ? 'bg-[#0B0B0D] text-white'          : '',
              active ? 'border border-[#0B0B0D] text-[#0B0B0D]' : '',
              !done && !active ? 'border border-[#E9E9EA] bg-[#F9F9FA] text-[#8D8E91]' : '',
            ].join(' ')}>
              {done ? <CheckCircle2 size={13} /> : i + 1}
            </span>
            <span className={`hidden text-xs font-medium sm:block ${active ? 'text-[#0B0B0D]' : 'text-[#8D8E91]'}`}>
              {label}
            </span>
            {i < STEPS.length - 1 && (
              <span className={`h-px w-4 sm:w-6 ${i < current ? 'bg-[#0B0B0D]' : 'bg-[#E9E9EA]'}`} />
            )}
          </li>
        )
      })}
    </ol>
  )
}

/* ------------------------------------------------------------------ */
/* Error banner                                                        */
/* ------------------------------------------------------------------ */

function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {message}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function OnboardingRiderPage() {
  const { user, loading } = useRequireRole('rider')
  const { refresh, logout } = useAuth()
  const router              = useRouter()

  const [step, setStep]   = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [hydrated, setHydrated]     = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)

  const EMPTY_DATA: FormData = {
    area: '', photoDataUrl: null, companyCode: '',
    nationalId: '', idFrontDataUrl: null, idBackDataUrl: null,
    vehicleType: '',
    licenceNumber: '', licenceClass: '', licenceIssueDate: '', licenceExpiryDate: '',
    licenceFrontDataUrl: null, licenceBackDataUrl: null,
    plateNumber: '', vehicleRegistrationNumber: '',
    vehiclePhotoDataUrl: null, vehicleRegDocDataUrl: null,
    roadworthinessDataUrl: null, insuranceDataUrl: null,
  }

  const [data, setData] = useState<FormData>(EMPTY_DATA)

  /* ---- Draft key — scoped to the rider's user ID ---- */
  const draftKey = user ? `astra_rider_onboarding_draft_${user.id}` : null

  /* ---- Hydrate from localStorage once user is known ---- */
  useEffect(() => {
    if (!draftKey || hydrated) return
    try {
      const raw = localStorage.getItem(draftKey)
      if (raw) {
        const { step: savedStep, data: savedData } = JSON.parse(raw)
        if (typeof savedStep === 'number') setStep(savedStep)
        if (savedData && typeof savedData === 'object') setData(savedData)
        setDraftRestored(true)
        setTimeout(() => setDraftRestored(false), 4000)
      }
    } catch { /* corrupt draft — ignore */ }
    setHydrated(true)
  }, [draftKey, hydrated])

  /* ---- Persist draft on every change ---- */
  useEffect(() => {
    if (!draftKey || !hydrated) return
    try {
      localStorage.setItem(draftKey, JSON.stringify({ step, data }))
    } catch { /* storage full — silent */ }
  }, [draftKey, hydrated, step, data])

  if (loading || !user || user.role !== 'rider') return <PageLoader />
  // Don't render the form until localStorage has been read — prevents
  // a brief flash of the empty form before the draft is restored.
  if (!hydrated) return <PageLoader />

  const motorised = isMotorised(data.vehicleType)

  /* ---- Validation per step ---- */
  function validate(): string | null {
    if (step === 0) {
      if (!data.area)         return 'Select your area of operation.'
      if (!data.photoDataUrl) return 'Upload your profile photo.'
    }
    if (step === 1) {
      if (!data.nationalId.trim())   return 'Enter your national ID number.'
      if (!data.idFrontDataUrl)      return 'Upload the front of your ID card.'
      if (!data.idBackDataUrl)       return 'Upload the back of your ID card.'
    }
    if (step === 2) {
      if (!data.vehicleType) return 'Select your vehicle type.'
    }
    if (step === 3 && motorised) {
      if (!data.licenceNumber.trim())     return 'Enter your driving licence number.'
      if (!data.licenceClass.trim())      return 'Enter your licence class / category.'
      if (!data.licenceIssueDate)         return 'Enter the licence issue date.'
      if (!data.licenceExpiryDate)        return 'Enter the licence expiry date.'
      if (!data.licenceFrontDataUrl)      return 'Upload the front of your driving licence.'
      if (!data.licenceBackDataUrl)       return 'Upload the back of your driving licence.'
      if (!data.plateNumber.trim())       return 'Enter your vehicle plate number.'
      if (!data.vehicleRegistrationNumber.trim()) return 'Enter your vehicle registration number.'
      if (!data.vehiclePhotoDataUrl)      return 'Upload a photo of your vehicle.'
    }
    return null
  }

  const next = () => {
    const err = validate()
    if (err) { setFieldError(err); return }
    setFieldError(null)
    setStep(s => s + 1)
  }

  const back = () => { setFieldError(null); setStep(s => s - 1) }

  const submit = async () => {
    const err = validate()
    if (err) { setFieldError(err); return }
    if (!data.vehicleType) return

    setSubmitting(true)

    // If a company code was entered, validate and join before onboarding
    if (data.companyCode.trim()) {
      const joinRes = await joinCompany(user.id, data.companyCode.trim())
      if (!joinRes.ok) {
        setFieldError(joinRes.error ?? 'Invalid company code.')
        setSubmitting(false)
        return
      }
    }

    await completeRiderOnboarding(user.id, {
      area:          data.area,
      photoDataUrl:  data.photoDataUrl ?? undefined,
      nationalId:    data.nationalId,
      idFrontDataUrl: data.idFrontDataUrl!,
      idBackDataUrl:  data.idBackDataUrl!,
      vehicleType:   data.vehicleType,
      plateNumber:   data.plateNumber || undefined,
      vehicleRegistrationNumber: data.vehicleRegistrationNumber || undefined,
      vehiclePhotoDataUrl:  data.vehiclePhotoDataUrl  ?? undefined,
      vehicleRegDocDataUrl: data.vehicleRegDocDataUrl ?? undefined,
      roadworthinessDataUrl: data.roadworthinessDataUrl ?? undefined,
      insuranceDataUrl:     data.insuranceDataUrl      ?? undefined,
      licenceNumber:       motorised ? data.licenceNumber      : undefined,
      licenceClass:        motorised ? data.licenceClass       : undefined,
      licenceIssueDate:    motorised ? data.licenceIssueDate   : undefined,
      licenceExpiryDate:   motorised ? data.licenceExpiryDate  : undefined,
      licenceFrontDataUrl: motorised ? (data.licenceFrontDataUrl ?? undefined) : undefined,
      licenceBackDataUrl:  motorised ? (data.licenceBackDataUrl  ?? undefined) : undefined,
    })
    setSubmitting(false)
    // Clear the draft — onboarding complete
    if (draftKey) localStorage.removeItem(draftKey)
    await refresh()
    router.push('/rider/pending')
  }

  const set = <K extends keyof FormData>(key: K, value: FormData[K]) =>
    setData(prev => ({ ...prev, [key]: value }))

  /* ---- Titles per step ---- */
  const titles = [
    'Your profile',
    'Identity documents',
    'Your vehicle',
    motorised ? 'Licence & vehicle documents' : 'Vehicle documents',
  ]
  const subtitles = [
    'A photo and your operating area.',
    'Upload your national ID card — front and back.',
    'Select the vehicle you use for deliveries.',
    motorised
      ? 'Driving licence and vehicle registration are required for motorised vehicles.'
      : 'Provide any available vehicle documentation.',
  ]

  return (
    <AuthLayout
      step={<Steps current={step} />}
      title={titles[step]}
      subtitle={subtitles[step]}
    >
      <div className="grid gap-5">
        {/* Account switcher — lets a different rider log in without losing their own draft */}
        <div className="flex items-center justify-between border border-[#E9E9EA] bg-[#F9F9FA] px-4 py-3">
          <div className="min-w-0">
            <p className="text-xs text-[#8D8E91]">Signed in as</p>
            <p className="truncate text-sm font-medium text-[#0B0B0D]">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              if (draftKey) localStorage.removeItem(draftKey)
              await logout()
              router.push('/login')
            }}
            className="ml-4 flex shrink-0 items-center gap-1.5 text-xs font-medium text-[#8D8E91] hover:text-[#0B0B0D] transition"
          >
            <LogOut size={13} />
            Log out
          </button>
        </div>

        {draftRestored && (
          <div className="flex items-center gap-2 border border-[#E9E9EA] bg-[#F9F9FA] px-4 py-3 text-sm text-[#8D8E91]">
            <CheckCircle2 size={15} className="shrink-0 text-[#3A3D44]" />
            Your progress has been restored — carry on from where you left off.
          </div>
        )}
        {fieldError && <ErrorBanner message={fieldError} />}

        {/* ═══ STEP 0 — Personal ═══ */}
        {step === 0 && (
          <>
            <PhotoUpload
              label="Profile photo"
              value={data.photoDataUrl}
              onChange={v => set('photoDataUrl', v)}
              hint="Clear, well-lit face photo. Used to verify your identity on deliveries."
            />
            <Field label="Area of operation" htmlFor="area">
              <Select id="area" value={data.area} onChange={e => set('area', e.target.value)}>
                <option value="" disabled>Select an area</option>
                {AREAS.map(a => <option key={a} value={a}>{a}</option>)}
              </Select>
            </Field>
            <Field label="Company code" htmlFor="companyCode" optional
              hint="If you are joining a delivery company, enter their 8-character code. Leave blank if you are an independent rider.">
              <Input
                id="companyCode"
                value={data.companyCode}
                onChange={e => set('companyCode', e.target.value.toUpperCase())}
                placeholder="e.g. AB12CD34"
                maxLength={8}
                className="font-mono tracking-widest uppercase"
              />
            </Field>
          </>
        )}

        {/* ═══ STEP 1 — Identity ═══ */}
        {step === 1 && (
          <>
            <Field label="National ID number" htmlFor="nationalId">
              <Input id="nationalId" value={data.nationalId}
                onChange={e => set('nationalId', e.target.value)}
                placeholder="ID-992013" autoComplete="off" />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <PhotoUpload
                label="ID card — front"
                value={data.idFrontDataUrl}
                onChange={v => set('idFrontDataUrl', v)}
                hint="Full document, all corners visible."
              />
              <PhotoUpload
                label="ID card — back"
                value={data.idBackDataUrl}
                onChange={v => set('idBackDataUrl', v)}
                hint="Full document, all corners visible."
              />
            </div>
          </>
        )}

        {/* ═══ STEP 2 — Vehicle selection ═══ */}
        {step === 2 && (
          <div className="grid gap-3">
            {VEHICLE_TYPES.map(v => (
              <button key={v.value} type="button"
                onClick={() => set('vehicleType', v.value)}
                className={[
                  'flex items-center justify-between border px-4 py-3.5 text-left transition',
                  data.vehicleType === v.value
                    ? 'border-[#0B0B0D] bg-[#0B0B0D] text-white'
                    : 'border-[#E9E9EA] bg-white text-[#0B0B0D] hover:border-[#8D8E91]',
                ].join(' ')}>
                <span className="font-medium">{v.label}</span>
                <span className={`text-xs ${data.vehicleType === v.value ? 'text-[#8D8E91]' : 'text-[#C9CACD]'}`}>
                  {v.motorised ? 'Motorised' : 'Non-motorised'}
                </span>
              </button>
            ))}
            {data.vehicleType && !motorised && (
              <p className="text-xs text-[#8D8E91] border border-[#E9E9EA] bg-[#F9F9FA] px-4 py-3">
                Driving licence is not required for bicycle riders.
                You may still upload vehicle documents if applicable.
              </p>
            )}
          </div>
        )}

        {/* ═══ STEP 3 — Licence + vehicle docs ═══ */}
        {step === 3 && (
          <>
            {/* Driving licence — only for motorised */}
            {motorised && (
              <section>
                <p className="mb-3 text-xs font-medium uppercase tracking-widest text-[#8D8E91]">
                  Driving licence
                </p>
                <div className="grid gap-4">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Licence number" htmlFor="licenceNumber">
                      <Input id="licenceNumber" value={data.licenceNumber}
                        onChange={e => set('licenceNumber', e.target.value)}
                        placeholder="DL-123456" />
                    </Field>
                    <Field label="Licence class / category" htmlFor="licenceClass">
                      <Input id="licenceClass" value={data.licenceClass}
                        onChange={e => set('licenceClass', e.target.value)}
                        placeholder="A, B, C…" />
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Date of issue" htmlFor="licenceIssueDate">
                      <Input id="licenceIssueDate" type="date"
                        value={data.licenceIssueDate}
                        onChange={e => set('licenceIssueDate', e.target.value)} />
                    </Field>
                    <Field label="Expiry date" htmlFor="licenceExpiryDate">
                      <Input id="licenceExpiryDate" type="date"
                        value={data.licenceExpiryDate}
                        onChange={e => set('licenceExpiryDate', e.target.value)} />
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <PhotoUpload
                      label="Licence — front"
                      value={data.licenceFrontDataUrl}
                      onChange={v => set('licenceFrontDataUrl', v)} />
                    <PhotoUpload
                      label="Licence — back"
                      value={data.licenceBackDataUrl}
                      onChange={v => set('licenceBackDataUrl', v)} />
                  </div>
                </div>
              </section>
            )}

            {/* Vehicle documentation */}
            <section>
              <p className="mb-3 text-xs font-medium uppercase tracking-widest text-[#8D8E91]">
                Vehicle documentation
              </p>
              <div className="grid gap-4">
                {motorised && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Plate number" htmlFor="plateNumber">
                      <Input id="plateNumber" value={data.plateNumber}
                        onChange={e => set('plateNumber', e.target.value)}
                        placeholder="ABC-1234" />
                    </Field>
                    <Field label="Registration number" htmlFor="vehicleRegNum">
                      <Input id="vehicleRegNum" value={data.vehicleRegistrationNumber}
                        onChange={e => set('vehicleRegistrationNumber', e.target.value)}
                        placeholder="REG-56789" />
                    </Field>
                  </div>
                )}
                <PhotoUpload
                  label="Vehicle photo"
                  value={data.vehiclePhotoDataUrl}
                  onChange={v => set('vehiclePhotoDataUrl', v)}
                  required={motorised}
                  hint="Clear photo showing the full vehicle." />
                <PhotoUpload
                  label="Registration document"
                  value={data.vehicleRegDocDataUrl}
                  onChange={v => set('vehicleRegDocDataUrl', v)}
                  required={motorised}
                  hint="Proof of vehicle ownership / registration." />
                <PhotoUpload
                  label="Roadworthiness certificate"
                  value={data.roadworthinessDataUrl}
                  onChange={v => set('roadworthinessDataUrl', v)}
                  required={false}
                  hint="Where applicable." />
                <PhotoUpload
                  label="Insurance document"
                  value={data.insuranceDataUrl}
                  onChange={v => set('insuranceDataUrl', v)}
                  required={false}
                  hint="Valid insurance where applicable." />
              </div>
            </section>
          </>
        )}

        {/* Navigation */}
        <div className="flex gap-3 pt-2">
          {step > 0 && (
            <button type="button" onClick={back}
              className="inline-flex items-center gap-2 border border-[#E9E9EA] px-4 py-3 text-xs font-medium uppercase tracking-widest text-[#0B0B0D] hover:bg-[#F9F9FA] transition">
              <ArrowLeft size={14} /> Back
            </button>
          )}
          {step < 3 ? (
            <button type="button" onClick={next}
              className="ml-auto inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-6 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
              Continue <ArrowRight size={14} />
            </button>
          ) : (
            <button type="button" onClick={submit} disabled={submitting}
              className="ml-auto inline-flex items-center gap-2 border border-[#0B0B0D] bg-[#0B0B0D] px-6 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] disabled:opacity-60 transition">
              {submitting
                ? <><span className="size-3.5 animate-spin rounded-full border-2 border-white/30 border-t-white" /> Submitting…</>
                : <>Submit for review <ArrowRight size={14} /></>
              }
            </button>
          )}
        </div>

        {step === 3 && !submitting && (
          <button type="button" onClick={submit}
            className="hidden"
            aria-hidden
          />
        )}
        {step === 3 && (
          <div className="mt-2">
            <button type="button"
              disabled={submitting}
              onClick={submit}
              className={[
                'hidden',  // the SubmitButton above handles this
              ].join(' ')} />
          </div>
        )}
      </div>
    </AuthLayout>
  )
}
