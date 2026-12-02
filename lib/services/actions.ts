'use server'

import { eq, and, asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { services } from '@/lib/db/schema'
import type { Service, PricingModel, DeliveryType } from '@/lib/db/schema'

export type { Service, PricingModel, DeliveryType }

/* ------------------------------------------------------------------ */
/* Input type                                                          */
/* ------------------------------------------------------------------ */

export interface UpsertServiceInput {
  id?:                string
  sellerId:           string
  name:               string
  category:           string
  description?:       string
  imageDataUrl?:      string | null
  pricingModel:       PricingModel
  price:              number          // cents; 0 for quote-based
  deliveryType:       DeliveryType
  serviceArea?:       string
  estimatedDuration?: string
  inclusions?:        string[]        // stored as JSON
  available?:         boolean
}

/* ------------------------------------------------------------------ */
/* Queries                                                             */
/* ------------------------------------------------------------------ */

export async function getSellerServices(sellerId: string): Promise<Service[]> {
  return db
    .select()
    .from(services)
    .where(eq(services.sellerId, sellerId))
    .orderBy(asc(services.position), asc(services.createdAt))
}

export async function getPublicServices(sellerId: string): Promise<Service[]> {
  return db
    .select()
    .from(services)
    .where(and(eq(services.sellerId, sellerId), eq(services.available, true)))
    .orderBy(asc(services.position), asc(services.createdAt))
}

/* ------------------------------------------------------------------ */
/* Mutations                                                           */
/* ------------------------------------------------------------------ */

export async function upsertService(
  input: UpsertServiceInput,
): Promise<{ ok: true; service: Service } | { ok: false; error: string }> {
  if (!input.name.trim())     return { ok: false, error: 'Service name is required.' }
  if (!input.category.trim()) return { ok: false, error: 'Category is required.' }
  if (input.price < 0)        return { ok: false, error: 'Price cannot be negative.' }

  const inclusionsJson = input.inclusions?.length
    ? JSON.stringify(input.inclusions.filter(Boolean))
    : null

  if (input.id) {
    const [existing] = await db
      .select({ id: services.id })
      .from(services)
      .where(and(eq(services.id, input.id), eq(services.sellerId, input.sellerId)))
      .limit(1)
    if (!existing) return { ok: false, error: 'Service not found.' }

    const [updated] = await db
      .update(services)
      .set({
        name:              input.name.trim(),
        category:          input.category,
        description:       input.description?.trim() || null,
        imageDataUrl:      input.imageDataUrl ?? null,
        pricingModel:      input.pricingModel,
        price:             input.price,
        deliveryType:      input.deliveryType,
        serviceArea:       input.serviceArea?.trim() || null,
        estimatedDuration: input.estimatedDuration?.trim() || null,
        inclusions:        inclusionsJson,
        available:         input.available ?? true,
      })
      .where(eq(services.id, input.id))
      .returning()
    return updated ? { ok: true, service: updated } : { ok: false, error: 'Update failed.' }
  }

  // Create — next position
  const existing = await db
    .select({ position: services.position })
    .from(services)
    .where(eq(services.sellerId, input.sellerId))
    .orderBy(asc(services.position))
  const nextPosition = existing.length > 0
    ? (existing[existing.length - 1]?.position ?? 0) + 1
    : 0

  const [created] = await db
    .insert(services)
    .values({
      sellerId:          input.sellerId,
      name:              input.name.trim(),
      category:          input.category,
      description:       input.description?.trim() || null,
      imageDataUrl:      input.imageDataUrl ?? null,
      pricingModel:      input.pricingModel,
      price:             input.price,
      deliveryType:      input.deliveryType,
      serviceArea:       input.serviceArea?.trim() || null,
      estimatedDuration: input.estimatedDuration?.trim() || null,
      inclusions:        inclusionsJson,
      available:         input.available ?? true,
      position:          nextPosition,
    })
    .returning()
  return created ? { ok: true, service: created } : { ok: false, error: 'Could not create service.' }
}

export async function deleteService(id: string, sellerId: string): Promise<{ ok: boolean }> {
  const result = await db
    .delete(services)
    .where(and(eq(services.id, id), eq(services.sellerId, sellerId)))
    .returning({ id: services.id })
  return { ok: result.length > 0 }
}

export async function toggleServiceAvailability(
  id: string, sellerId: string, available: boolean,
): Promise<{ ok: boolean }> {
  const result = await db
    .update(services)
    .set({ available })
    .where(and(eq(services.id, id), eq(services.sellerId, sellerId)))
    .returning({ id: services.id })
  return { ok: result.length > 0 }
}
