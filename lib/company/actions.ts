'use server'

import { desc, eq, and, sql, gte } from 'drizzle-orm'

import { db } from '@/lib/db'
import { users, orders } from '@/lib/db/schema'
import type { SafeUser } from '@/lib/auth/types'
import type { User, Order, OrderStatus } from '@/lib/db/schema'

function sanitize(u: User): SafeUser {
  const { passwordHash, ...rest } = u
  return rest
}

/* ------------------------------------------------------------------ */
/* Riders                                                              */
/* ------------------------------------------------------------------ */

export async function getCompanyRiders(companyId: string): Promise<SafeUser[]> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.companyId, companyId))
    .orderBy(desc(users.createdAt))
  return rows.map(sanitize)
}

export async function companySetRiderStatus(
  riderId: string,
  companyId: string,
  status: 'approved' | 'suspended' | 'pending',
): Promise<{ ok: boolean }> {
  const result = await db
    .update(users)
    .set({ riderStatus: status })
    .where(and(eq(users.id, riderId), eq(users.companyId, companyId)))
    .returning({ id: users.id })
  return { ok: result.length > 0 }
}

/** Remove a rider from this company (clears their companyId). */
export async function removeRiderFromCompany(
  riderId: string,
  companyId: string,
): Promise<{ ok: boolean }> {
  const result = await db
    .update(users)
    .set({ companyId: null })
    .where(and(eq(users.id, riderId), eq(users.companyId, companyId)))
    .returning({ id: users.id })
  return { ok: result.length > 0 }
}

/* ------------------------------------------------------------------ */
/* Available jobs — shared pool, company can assign to a rider        */
/* ------------------------------------------------------------------ */

export interface AvailableJob extends Order {
  sellerName:        string | null
  sellerPickupAddress: string | null
}

export async function getAvailableJobs(): Promise<AvailableJob[]> {
  const sellers = users

  const rows = await db
    .select({
      id:              orders.id,
      sellerId:        orders.sellerId,
      riderId:         orders.riderId,
      status:          orders.status,
      customerName:    orders.customerName,
      customerPhone:   orders.customerPhone,
      deliveryAddress: orders.deliveryAddress,
      note:            orders.note,
      createdAt:       orders.createdAt,
      updatedAt:       orders.updatedAt,
      sellerName:          sellers.businessName,
      sellerPickupAddress: sellers.pickupAddress,
    })
    .from(orders)
    .leftJoin(sellers, eq(orders.sellerId, sellers.id))
    .where(and(
      eq(orders.status, 'assigned'),
      sql`${orders.riderId} IS NULL`,
    ))
    .orderBy(desc(orders.createdAt))

  return rows as AvailableJob[]
}

/** Company dispatcher assigns a job to one of their riders. */
export async function assignJobToRider(
  orderId: string,
  riderId: string,
  companyId: string,
): Promise<{ ok: boolean; error?: string }> {
  // Verify the rider belongs to this company and is approved
  const [rider] = await db
    .select({ id: users.id, companyId: users.companyId, riderStatus: users.riderStatus })
    .from(users)
    .where(eq(users.id, riderId))
    .limit(1)

  if (!rider)                        return { ok: false, error: 'Rider not found.' }
  if (rider.companyId !== companyId) return { ok: false, error: 'Rider does not belong to your company.' }
  if (rider.riderStatus !== 'approved') return { ok: false, error: 'Rider is not active.' }

  // Claim the order for this rider
  const result = await db
    .update(orders)
    .set({ riderId, updatedAt: new Date() })
    .where(and(
      eq(orders.id, orderId),
      eq(orders.status, 'assigned'),
      sql`${orders.riderId} IS NULL`,
    ))
    .returning({ id: orders.id })

  if (!result.length) return { ok: false, error: 'Job is no longer available.' }
  return { ok: true }
}

/* ------------------------------------------------------------------ */
/* Active deliveries — orders held by this company's riders           */
/* ------------------------------------------------------------------ */

export interface CompanyDelivery extends Order {
  riderName:  string | null
  riderPhone: string | null
  riderPhoto: string | null
}

export async function getCompanyDeliveries(companyId: string): Promise<CompanyDelivery[]> {
  const riderRows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.companyId, companyId))

  if (riderRows.length === 0) return []

  const riderIds = riderRows.map(r => r.id)

  const rows = await db
    .select({
      id:              orders.id,
      sellerId:        orders.sellerId,
      riderId:         orders.riderId,
      status:          orders.status,
      customerName:    orders.customerName,
      customerPhone:   orders.customerPhone,
      deliveryAddress: orders.deliveryAddress,
      note:            orders.note,
      createdAt:       orders.createdAt,
      updatedAt:       orders.updatedAt,
      riderName:       users.name,
      riderPhone:      users.phone,
      riderPhoto:      users.photoDataUrl,
    })
    .from(orders)
    .leftJoin(users, eq(orders.riderId, users.id))
    .orderBy(desc(orders.createdAt))

  return rows
    .filter(o => o.riderId && riderIds.includes(o.riderId))
    .slice(0, 100) as CompanyDelivery[]
}

/* ------------------------------------------------------------------ */
/* Analytics                                                          */
/* ------------------------------------------------------------------ */

export interface DailyDeliveryCount { date: string; deliveries: number }

export async function getCompanyDailyDeliveries(
  companyId: string,
  days = 7,
): Promise<DailyDeliveryCount[]> {
  const riderRows = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.companyId, companyId))

  const since = new Date()
  since.setDate(since.getDate() - days + 1)
  since.setHours(0, 0, 0, 0)

  const empty = Array.from({ length: days }, (_, i) => {
    const d = new Date(since); d.setDate(d.getDate() + i)
    return { date: d.toISOString().slice(0, 10), deliveries: 0 }
  })

  if (riderRows.length === 0) return empty

  const riderIds = riderRows.map(r => r.id)

  const allDelivered = await db
    .select({ riderId: orders.riderId, updatedAt: orders.updatedAt })
    .from(orders)
    .where(and(eq(orders.status, 'delivered'), gte(orders.updatedAt, since)))

  const map = new Map<string, number>()
  for (const o of allDelivered.filter(o => o.riderId && riderIds.includes(o.riderId))) {
    if (!o.updatedAt) continue
    const key = new Date(o.updatedAt).toISOString().slice(0, 10)
    map.set(key, (map.get(key) ?? 0) + 1)
  }

  return empty.map(e => ({ ...e, deliveries: map.get(e.date) ?? 0 }))
}

export interface RiderPerformance {
  name:       string
  photo:      string | null
  delivered:  number
  inProgress: number
}

export async function getCompanyRiderPerformance(
  companyId: string,
): Promise<RiderPerformance[]> {
  const riderRows = await getCompanyRiders(companyId)
  if (riderRows.length === 0) return []

  const riderIds = riderRows.map(r => r.id)
  const allOrders = await db
    .select({ riderId: orders.riderId, status: orders.status })
    .from(orders)

  const co = allOrders.filter(o => o.riderId && riderIds.includes(o.riderId))

  return riderRows
    .map(r => ({
      name:       r.name.split(' ')[0],
      photo:      r.photoDataUrl ?? null,
      delivered:  co.filter(o => o.riderId === r.id && o.status === 'delivered').length,
      inProgress: co.filter(o => o.riderId === r.id && (o.status === 'assigned' || o.status === 'picked_up')).length,
    }))
    .filter(r => r.delivered > 0 || r.inProgress > 0)
    .sort((a, b) => b.delivered - a.delivered)
    .slice(0, 8)
}

/* ------------------------------------------------------------------ */
/* Stats                                                               */
/* ------------------------------------------------------------------ */

export async function getCompanyStats(companyId: string) {
  const [riderRows, deliveryRows] = await Promise.all([
    getCompanyRiders(companyId),
    getCompanyDeliveries(companyId),
  ])

  const today = new Date()
  const isToday = (d: Date | null) => {
    if (!d) return false
    const dt = new Date(d)
    return dt.getDate() === today.getDate() &&
           dt.getMonth() === today.getMonth() &&
           dt.getFullYear() === today.getFullYear()
  }

  return {
    totalRiders:     riderRows.length,
    activeRiders:    riderRows.filter(r => r.riderStatus === 'approved').length,
    pendingRiders:   riderRows.filter(r => r.riderStatus === 'pending').length,
    suspendedRiders: riderRows.filter(r => r.riderStatus === 'suspended').length,
    inProgress:      deliveryRows.filter(o => o.status === 'assigned' || o.status === 'picked_up').length,
    deliveredToday:  deliveryRows.filter(o => o.status === 'delivered' && isToday(o.updatedAt)).length,
    totalDeliveries: deliveryRows.filter(o => o.status === 'delivered').length,
  }
}

/* ------------------------------------------------------------------ */
/* Rider join — rider submits a company code to join                  */
/* ------------------------------------------------------------------ */

/** Returns the company name if the code is valid, null otherwise. */
export async function lookupCompanyCode(code: string): Promise<{ id: string; name: string } | null> {
  // Company code = first 8 chars of the company user ID (uppercase)
  const rows = await db
    .select({ id: users.id, businessName: users.businessName, name: users.name })
    .from(users)
    .where(eq(users.role, 'delivery_company'))

  const match = rows.find(r => r.id.slice(0, 8).toUpperCase() === code.trim().toUpperCase())
  if (!match) return null
  return { id: match.id, name: match.businessName ?? match.name }
}

export async function joinCompany(
  riderId: string,
  companyCode: string,
): Promise<{ ok: boolean; error?: string; companyName?: string }> {
  const company = await lookupCompanyCode(companyCode)
  if (!company) return { ok: false, error: 'Company code not found. Check the code and try again.' }

  await db
    .update(users)
    .set({ companyId: company.id })
    .where(eq(users.id, riderId))

  return { ok: true, companyName: company.name }
}
