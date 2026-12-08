'use server'

import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { users } from '@/lib/db/schema'

export async function updateCompanySettings(
  userId: string,
  data: { businessName: string; phone?: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const result = await db
    .update(users)
    .set({
      businessName: data.businessName.trim(),
      phone:        data.phone?.trim() || null,
    })
    .where(eq(users.id, userId))
    .returning({ id: users.id })

  if (!result.length) return { ok: false, error: 'Could not update settings.' }
  return { ok: true }
}
