'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { DashboardShell } from '@/components/dashboard/dashboard-shell'
import { PageLoader } from '@/components/auth/page-loader'
import { useRequireRole } from '@/components/auth/guards'
import { useAuth } from '@/components/auth/auth-provider'
import { COMPANY_NAV } from '@/components/company/company-nav'
import { Field } from '@/components/auth/field'
import { Input } from '@/components/ui/input'
import { SubmitButton } from '@/components/auth/submit-button'
import { updateCompanySettings } from '@/lib/company/settings-actions'

const schema = z.object({
  businessName: z.string().min(2, 'Enter your company name'),
  phone:        z.string().optional(),
})
type FormValues = z.infer<typeof schema>

export default function CompanySettingsPage() {
  const { user, loading } = useRequireRole('delivery_company')
  const { refresh }       = useAuth()
  const [saved,  setSaved]  = useState(false)
  const [error,  setError]  = useState<string | null>(null)

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { businessName: '', phone: '' },
  })
  const { errors, isSubmitting } = form.formState

  useEffect(() => {
    if (user) {
      form.reset({
        businessName: user.businessName ?? '',
        phone:        user.phone        ?? '',
      })
    }
  }, [user, form])

  if (loading || !user || user.role !== 'delivery_company') return <PageLoader />

  const onSubmit = async (values: FormValues) => {
    setError(null)
    const res = await updateCompanySettings(user.id, values)
    if (!res.ok) { setError(res.error); return }
    await refresh()
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  const companyCode = user.id.slice(0, 8).toUpperCase()

  return (
    <DashboardShell user={user} navItems={COMPANY_NAV}>

      <div className="mb-6">
        <h1 className="text-2xl font-light tracking-tight text-[#0B0B0D]">Settings</h1>
        <p className="mt-0.5 text-sm text-[#8D8E91]">Manage your company profile.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">

        {/* Profile form */}
        <div className="border border-[#E9E9EA] bg-white px-6 py-6">
          <h2 className="mb-5 text-sm font-semibold uppercase tracking-widest text-[#8D8E91]">
            Company profile
          </h2>
          <form onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-5" noValidate>
            {error && (
              <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>
            )}
            {saved && (
              <p className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
                Changes saved.
              </p>
            )}
            <Field label="Company name" htmlFor="businessName" error={errors.businessName?.message}>
              <Input id="businessName" autoComplete="organization"
                placeholder="Swift Logistics Ltd."
                aria-invalid={!!errors.businessName}
                {...form.register('businessName')} />
            </Field>
            <Field label="Phone number" htmlFor="phone" optional>
              <Input id="phone" type="tel" autoComplete="tel"
                placeholder="+233 55 000 0000"
                {...form.register('phone')} />
            </Field>
            <div className="pt-1">
              <SubmitButton loading={isSubmitting}>Save changes</SubmitButton>
            </div>
          </form>
        </div>

        {/* Account info */}
        <div className="flex flex-col gap-4">
          <div className="border border-[#E9E9EA] bg-white px-5 py-5">
            <h2 className="mb-4 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
              Account
            </h2>
            <div className="flex flex-col gap-3 text-sm">
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-widest text-[#C9CACD]">Email</span>
                <span className="text-right text-[#0B0B0D]">{user.email}</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold uppercase tracking-widest text-[#C9CACD]">Role</span>
                <span className="text-[#0B0B0D]">Delivery company</span>
              </div>
            </div>
          </div>

          <div className="border border-[#E9E9EA] bg-white px-5 py-5">
            <h2 className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
              Company code
            </h2>
            <p className="mb-3 text-xs text-[#C9CACD]">
              Share this with riders so they can join your fleet during registration.
            </p>
            <div className="border border-[#E9E9EA] bg-[#F9F9FA] px-4 py-3 text-center font-mono text-xl font-semibold tracking-widest text-[#0B0B0D]">
              {companyCode}
            </div>
          </div>
        </div>
      </div>
    </DashboardShell>
  )
}
