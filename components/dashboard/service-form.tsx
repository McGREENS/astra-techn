'use client'

import { useRef, useState } from 'react'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ImagePlus, Plus, Trash2, X } from 'lucide-react'

import { Field } from '@/components/auth/field'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { SubmitButton } from '@/components/auth/submit-button'
import { upsertService } from '@/lib/services/actions'
import { SERVICE_CATEGORIES } from '@/lib/services/constants'
import { fileToResizedDataUrl } from '@/lib/image'
import type { Service } from '@/lib/services/actions'

/* ------------------------------------------------------------------ */
/* Schema                                                              */
/* ------------------------------------------------------------------ */

const PRICING_MODELS = [
  { value: 'fixed',  label: 'Fixed fee'            },
  { value: 'hourly', label: 'Hourly rate'           },
  { value: 'from',   label: 'Starting from (quote)' },
] as const

const DELIVERY_TYPES = [
  { value: 'to_customer',  label: 'I go to the customer'      },
  { value: 'at_location',  label: 'Customer comes to me'      },
  { value: 'remote',       label: 'Remote / online'            },
] as const

const DURATIONS = [
  '30 minutes', '1 hour', '2 hours', '3 hours',
  'Half day', 'Full day', 'Multi-day', 'Flexible',
]

const schema = z.object({
  name:              z.string().min(2, 'Enter a service name'),
  category:          z.string().min(1, 'Select a category'),
  description:       z.string().min(10, 'Add a description — at least 10 characters'),
  pricingModel:      z.enum(['fixed', 'hourly', 'from']),
  price:             z.preprocess(v => Math.round(Number(v) * 100), z.number().min(0)),
  deliveryType:      z.enum(['to_customer', 'at_location', 'remote']),
  serviceArea:       z.string().optional(),
  estimatedDuration: z.string().optional(),
  inclusions:        z.array(z.object({ text: z.string() })).optional(),
})

type FormValues = {
  name:              string
  category:          string
  description:       string
  pricingModel:      'fixed' | 'hourly' | 'from'
  price:             number
  deliveryType:      'to_customer' | 'at_location' | 'remote'
  serviceArea?:      string
  estimatedDuration?: string
  inclusions?:       { text: string }[]
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function ServiceForm({
  sellerId,
  service,
  onDone,
  onClose,
}: {
  sellerId: string
  service?: Service
  onDone: (s: Service) => void
  onClose: () => void
}) {
  const [image, setImage]           = useState<string | null>(service?.imageDataUrl ?? null)
  const [imageError, setImageError] = useState<string | null>(null)
  const [serverError, setServerError] = useState<string | null>(null)
  const imgRef = useRef<HTMLInputElement>(null)

  const existingInclusions = (() => {
    if (!service?.inclusions) return [{ text: '' }]
    try { return (JSON.parse(service.inclusions) as string[]).map(t => ({ text: t })) }
    catch { return [{ text: '' }] }
  })()

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as any,
    defaultValues: {
      name:              service?.name        ?? '',
      category:          service?.category    ?? '',
      description:       service?.description ?? '',
      pricingModel:      service?.pricingModel ?? 'fixed',
      price:             service ? service.price / 100 : 0,
      deliveryType:      service?.deliveryType ?? 'to_customer',
      serviceArea:       service?.serviceArea       ?? '',
      estimatedDuration: service?.estimatedDuration ?? '',
      inclusions:        existingInclusions,
    },
  })

  const { fields, append, remove } = useFieldArray({
    control: form.control, name: 'inclusions',
  })
  const { errors, isSubmitting } = form.formState
  const pricingModel = form.watch('pricingModel')

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setImageError(null)
    try { setImage(await fileToResizedDataUrl(file, 800)) }
    catch { setImageError('Could not read that image.') }
    e.target.value = ''
  }

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    const res = await upsertService({
      id:                service?.id,
      sellerId,
      name:              values.name,
      category:          values.category,
      description:       values.description,
      imageDataUrl:      image,
      pricingModel:      values.pricingModel,
      price:             values.price,
      deliveryType:      values.deliveryType,
      serviceArea:       values.serviceArea,
      estimatedDuration: values.estimatedDuration,
      inclusions:        (values.inclusions ?? []).map(i => i.text).filter(Boolean),
    })
    if (!res.ok) { setServerError(res.error); return }
    onDone(res.service)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center">
      <div className="w-full max-w-xl bg-white shadow-2xl max-h-[90dvh] flex flex-col">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E9E9EA] px-6 py-4">
          <div>
            <h2 className="text-base font-medium text-[#0B0B0D]">
              {service ? 'Edit service' : 'Add service'}
            </h2>
            <p className="mt-0.5 text-xs text-[#8D8E91]">
              Fill in what you offer — customers will book directly from your store.
            </p>
          </div>
          <button type="button" onClick={onClose}
            className="grid size-8 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition"
            aria-label="Close">
            <X size={17} />
          </button>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-5 overflow-y-auto px-6 py-5" noValidate>

          {serverError && (
            <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {serverError}
            </p>
          )}

          {/* ── Identity ── */}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Service name" htmlFor="name" error={errors.name?.message}>
              <Input id="name" placeholder="Home deep cleaning"
                {...form.register('name')} aria-invalid={!!errors.name} />
            </Field>
            <Field label="Category" htmlFor="category" error={errors.category?.message}>
              <Select id="category" aria-invalid={!!errors.category} {...form.register('category')}>
                <option value="" disabled>Select a category</option>
                {SERVICE_CATEGORIES.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </Field>
          </div>

          <Field label="Description" htmlFor="description" error={errors.description?.message}
            hint="Explain what's included, what the customer can expect, and any requirements.">
            <textarea
              id="description"
              rows={3}
              placeholder="Professional deep cleaning service covering all rooms. Includes dusting, mopping, bathroom sanitation, and kitchen cleaning."
              className="w-full border border-[#C9CACD] bg-white px-3.5 py-3 text-sm text-[#0B0B0D] outline-none placeholder:text-[#8D8E91] focus:border-[#8D8E91] focus:ring-2 focus:ring-[#CFD9F6]/50 resize-none"
              {...form.register('description')}
            />
          </Field>

          {/* ── Service photo ── */}
          <div className="grid gap-1.5">
            <span className="text-sm font-medium text-[#0B0B0D]">Service photo <span className="text-xs font-normal text-[#8D8E91]">— Optional</span></span>
            <button type="button" onClick={() => imgRef.current?.click()}
              className="group relative flex h-36 w-full items-center justify-center border border-dashed border-[#C9CACD] bg-[#F9F9FA] overflow-hidden hover:border-[#8D8E91] transition">
              {image
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={image} alt="Service" className="h-full w-full object-cover" />
                : <div className="flex flex-col items-center gap-2 text-[#C9CACD] group-hover:text-[#8D8E91] transition">
                    <ImagePlus size={24} />
                    <span className="text-xs font-medium uppercase tracking-widest">Upload photo</span>
                  </div>
              }
            </button>
            {image && (
              <button type="button" onClick={() => setImage(null)}
                className="self-start text-xs text-[#C9CACD] hover:text-red-500 transition">
                Remove photo
              </button>
            )}
            {imageError && <p className="text-xs text-red-500">{imageError}</p>}
            <input ref={imgRef} type="file" accept="image/*" className="sr-only" onChange={handleImage} />
          </div>

          {/* ── Pricing ── */}
          <div className="border border-[#E9E9EA] p-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-widest text-[#8D8E91]">Pricing</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Pricing model" htmlFor="pricingModel">
                <Select id="pricingModel" {...form.register('pricingModel')}>
                  {PRICING_MODELS.map(m => (
                    <option key={m.value} value={m.value}>{m.label}</option>
                  ))}
                </Select>
              </Field>
              <Field
                label={pricingModel === 'hourly' ? 'Rate per hour' : pricingModel === 'from' ? 'Starting from' : 'Price'}
                htmlFor="price"
                error={errors.price?.message}
                hint={pricingModel === 'from' ? 'Enter minimum price. Final quote may differ.' : pricingModel === 'fixed' ? 'Enter 0 to show "Quote on request".' : undefined}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm text-[#8D8E91]">$</span>
                  <Input id="price" type="number" min={0} step={0.01} placeholder="0.00"
                    className="pl-7"
                    {...form.register('price')} aria-invalid={!!errors.price} />
                </div>
              </Field>
            </div>
          </div>

          {/* ── Delivery & availability ── */}
          <div className="border border-[#E9E9EA] p-4">
            <p className="mb-3 text-xs font-medium uppercase tracking-widest text-[#8D8E91]">Delivery & location</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="How is it delivered?" htmlFor="deliveryType">
                <Select id="deliveryType" {...form.register('deliveryType')}>
                  {DELIVERY_TYPES.map(d => (
                    <option key={d.value} value={d.value}>{d.label}</option>
                  ))}
                </Select>
              </Field>
              <Field label="Service area" htmlFor="serviceArea" optional>
                <Input id="serviceArea" placeholder="Kigali, Remera area"
                  {...form.register('serviceArea')} />
              </Field>
            </div>
            <div className="mt-4">
              <Field label="Estimated duration" htmlFor="estimatedDuration" optional>
                <Select id="estimatedDuration" {...form.register('estimatedDuration')}>
                  <option value="">Select duration</option>
                  {DURATIONS.map(d => <option key={d} value={d}>{d}</option>)}
                </Select>
              </Field>
            </div>
          </div>

          {/* ── What's included ── */}
          <div className="border border-[#E9E9EA] p-4">
            <p className="mb-1 text-xs font-medium uppercase tracking-widest text-[#8D8E91]">What&rsquo;s included</p>
            <p className="mb-3 text-xs text-[#C9CACD]">List the specific things covered in this service.</p>
            <div className="grid gap-2">
              {fields.map((field, i) => (
                <div key={field.id} className="flex gap-2">
                  <Input
                    placeholder={`e.g. ${['All rooms cleaned', 'Equipment provided', 'Eco-friendly products'][i] ?? 'Included item'}`}
                    {...form.register(`inclusions.${i}.text`)}
                  />
                  <button type="button" onClick={() => remove(i)}
                    disabled={fields.length === 1}
                    className="grid size-10 shrink-0 place-items-center text-[#C9CACD] hover:text-red-500 disabled:opacity-30 transition"
                    aria-label="Remove">
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
              <button type="button"
                onClick={() => append({ text: '' })}
                className="flex items-center gap-2 border border-dashed border-[#C9CACD] px-4 py-2.5 text-sm text-[#8D8E91] hover:border-[#8D8E91] hover:text-[#0B0B0D] transition">
                <Plus size={15} /> Add item
              </button>
            </div>
          </div>

          <SubmitButton loading={isSubmitting}>
            {service ? 'Save changes' : 'Add service'}
          </SubmitButton>
        </form>
      </div>
    </div>
  )
}
