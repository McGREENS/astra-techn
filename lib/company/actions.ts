'use server'

import { eq } from 'drizzle-orm'

import { db } from '@/lib/db'
import { users, orders } from '@/lib/db/schema'
import type { SafeUser } from '@/lib/auth/types'
import type { User, Order } from '@/lib/db/schema'

function sanitize(u: User): SafeUser {
  const { passwordHash, ...rest } = u
  return rest
}

/** All riders whose companyId matches this delivery company. */
export async function getCompanyRiders(companyId: string): Promise<SafeUser[]> {
  const rows = await db
    .select()
    .from(users)
    .where(eq(users.companyId, companyId))
  return rows.map(sanitize)
}

/** Recent orders assigned to any of this company's riders (last 50). */
export async function getCompanyOrders(companyId: string): Promise<Order[]> {
  // Get rider IDs for this company first
  const riders = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.companyId, companyId))

  if (riders.length === 0) return []

  const riderIds = riders.map(r => r.id)

  // Fetch orders where riderId is one of these riders
  const rows = await db
    .select()
    .from(orders)
    .orderBy(orders.createdAt)

  // Filter in JS — Drizzle sqlite doesn't support inArray with dynamic sets cleanly
  return rows
    .filter(o => o.riderId && riderIds.includes(o.riderId))
    .reverse()
    .slice(0, 50)
}
