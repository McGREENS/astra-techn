'use server'

import { desc, eq, and, count, sql, gte } from 'drizzle-orm'

import { db } from '@/lib/db'
import { orders, orderItems } from '@/lib/db/schema'
import type { Order, OrderItem, OrderStatus } from '@/lib/db/schema'

/* ---------- Types exposed to the UI ---------- */

export interface OrderWithItems extends Order {
  items: OrderItem[]
}

export interface OrderStats {
  total: number
  pending: number
  active: number    // assigned + picked_up
  delivered: number
  cancelled: number
}

/* ---------- Create order ---------- */

export interface CreateOrderInput {
  sellerId: string
  customerName: string
  customerPhone: string
  deliveryAddress: string
  note?: string
  items: { productName: string; quantity: number; unitPrice: number }[]
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<{ ok: true; order: Order } | { ok: false; error: string }> {
  if (!input.items.length) return { ok: false, error: 'Add at least one item' }

  const [order] = await db
    .insert(orders)
    .values({
      sellerId:        input.sellerId,
      customerName:    input.customerName.trim(),
      customerPhone:   input.customerPhone.trim(),
      deliveryAddress: input.deliveryAddress.trim(),
      note:            input.note?.trim() || null,
    })
    .returning()

  if (!order) return { ok: false, error: 'Could not create order' }

  await db.insert(orderItems).values(
    input.items.map((it) => ({
      orderId:     order.id,
      productName: it.productName.trim(),
      quantity:    it.quantity,
      unitPrice:   it.unitPrice,
    })),
  )

  return { ok: true, order }
}

/* ---------- Seller: list orders with items ---------- */

export async function getSellerOrders(sellerId: string): Promise<OrderWithItems[]> {
  const rows = await db
    .select()
    .from(orders)
    .where(eq(orders.sellerId, sellerId))
    .orderBy(desc(orders.createdAt))

  if (!rows.length) return []

  const ids = rows.map((o) => o.id)
  // Fetch all items for these orders in one query
  const allItems = await db
    .select()
    .from(orderItems)
    .where(sql`${orderItems.orderId} IN (${sql.join(ids.map((id) => sql`${id}`), sql`, `)})`)

  const itemsByOrder = new Map<string, OrderItem[]>()
  for (const item of allItems) {
    const list = itemsByOrder.get(item.orderId) ?? []
    list.push(item)
    itemsByOrder.set(item.orderId, list)
  }

  return rows.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] }))
}

/* ---------- Seller: orders per day (last N days) ---------- */

export interface DailyOrderCount { date: string; orders: number; revenue: number }

export async function getSellerOrdersPerDay(
  sellerId: string,
  days = 7,
): Promise<DailyOrderCount[]> {
  const since = new Date()
  since.setDate(since.getDate() - days + 1)
  since.setHours(0, 0, 0, 0)

  const rows = await db
    .select({
      date:    sql<string>`date(${orders.createdAt}, 'unixepoch')`,
      count:   count(),
      revenue: sql<number>`coalesce(sum(case when ${orders.status} = 'delivered' then 1 else 0 end), 0)`,
    })
    .from(orders)
    .where(and(eq(orders.sellerId, sellerId), gte(orders.createdAt, since)))
    .groupBy(sql`date(${orders.createdAt}, 'unixepoch')`)
    .orderBy(sql`date(${orders.createdAt}, 'unixepoch')`)

  const map = new Map(rows.map(r => [r.date, r]))
  const result: DailyOrderCount[] = []
  for (let i = 0; i < days; i++) {
    const d = new Date(since)
    d.setDate(d.getDate() + i)
    const key = d.toISOString().slice(0, 10)
    const row = map.get(key)
    result.push({ date: key, orders: row?.count ?? 0, revenue: row?.revenue ?? 0 })
  }
  return result
}

/* ---------- Seller: stats ---------- */export async function getSellerStats(sellerId: string): Promise<OrderStats> {
  const rows = await db
    .select({ status: orders.status, n: count() })
    .from(orders)
    .where(eq(orders.sellerId, sellerId))
    .groupBy(orders.status)

  const map: Record<string, number> = {}
  let total = 0
  for (const r of rows) {
    map[r.status] = r.n
    total += r.n
  }

  return {
    total,
    pending:   map['pending']   ?? 0,
    active:    (map['assigned'] ?? 0) + (map['picked_up'] ?? 0),
    delivered: map['delivered'] ?? 0,
    cancelled: map['cancelled'] ?? 0,
  }
}

/* ---------- Seller: advance order status ---------- */

export async function sellerAdvanceOrder(
  orderId: string,
  sellerId: string,
  to: Extract<OrderStatus, 'assigned' | 'picked_up' | 'delivered'>,
): Promise<{ ok: boolean; error?: string }> {
  const allowed: Record<typeof to, OrderStatus> = {
    assigned:  'pending',
    picked_up: 'assigned',
    delivered: 'picked_up',
  }
  const result = await db
    .update(orders)
    .set({ status: to, updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.sellerId, sellerId),
        eq(orders.status, allowed[to]),
      ),
    )
    .returning({ id: orders.id })
  if (!result.length) return { ok: false, error: 'Could not update order — status may have already changed.' }
  return { ok: true }
}

/* ---------- Customer: get live order status ---------- */

export async function getOrderStatus(
  orderId: string,
): Promise<{ status: OrderStatus; updatedAt: Date | null } | null> {
  const [row] = await db
    .select({ status: orders.status, updatedAt: orders.updatedAt })
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1)
  return row ?? null
}

export async function cancelOrder(
  orderId: string,
  sellerId: string,
): Promise<{ ok: boolean }> {
  const result = await db
    .update(orders)
    .set({ status: 'cancelled', updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.sellerId, sellerId),
        // Can only cancel if not yet picked up or delivered
        sql`${orders.status} IN ('pending', 'assigned')`,
      ),
    )
    .returning({ id: orders.id })

  return { ok: result.length > 0 }
}

/* ---------- Rider: list available & assigned orders ---------- */

export async function getAvailableOrders(): Promise<Order[]> {
  return db
    .select()
    .from(orders)
    .where(eq(orders.status, 'pending'))
    .orderBy(desc(orders.createdAt))
}

export async function getRiderOrders(riderId: string): Promise<Order[]> {
  return db
    .select()
    .from(orders)
    .where(and(eq(orders.riderId, riderId), sql`${orders.status} != 'cancelled'`))
    .orderBy(desc(orders.createdAt))
}

/* ---------- Rider: accept & advance order ---------- */

export async function acceptOrder(
  orderId: string,
  riderId: string,
): Promise<{ ok: boolean }> {
  // Rider claims an assigned (seller-accepted) order that has no rider yet
  const result = await db
    .update(orders)
    .set({ riderId, updatedAt: new Date() })
    .where(and(
      eq(orders.id, orderId),
      eq(orders.status, 'assigned'),
      sql`${orders.riderId} IS NULL`,
    ))
    .returning({ id: orders.id })
  return { ok: result.length > 0 }
}

export async function advanceOrderStatus(
  orderId: string,
  riderId: string,
  to: Extract<OrderStatus, 'picked_up' | 'delivered'>,
): Promise<{ ok: boolean }> {
  const allowed: Record<typeof to, OrderStatus> = {
    picked_up: 'assigned',
    delivered: 'picked_up',
  }
  const result = await db
    .update(orders)
    .set({ status: to, updatedAt: new Date() })
    .where(
      and(
        eq(orders.id, orderId),
        eq(orders.riderId, riderId),
        eq(orders.status, allowed[to]),
      ),
    )
    .returning({ id: orders.id })
  return { ok: result.length > 0 }
}

/* ---------- Rider: order with seller pickup address ---------- */

export interface OrderWithSeller extends Order {
  sellerPickupAddress: string | null
  sellerName: string | null
}

export async function getAvailableOrdersWithSeller(): Promise<OrderWithSeller[]> {
  const { users } = await import('@/lib/db/schema')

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
      sellerPickupAddress: users.pickupAddress,
      sellerName:          users.businessName,
    })
    .from(orders)
    .leftJoin(users, eq(orders.sellerId, users.id))
    // Show orders the seller has accepted (assigned) with no rider yet claimed
    .where(and(eq(orders.status, 'assigned'), sql`${orders.riderId} IS NULL`))
    .orderBy(desc(orders.createdAt))

  return rows as OrderWithSeller[]
}

export async function getRiderOrdersWithSeller(riderId: string): Promise<OrderWithSeller[]> {
  const { users } = await import('@/lib/db/schema')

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
      sellerPickupAddress: users.pickupAddress,
      sellerName:          users.businessName,
    })
    .from(orders)
    .leftJoin(users, eq(orders.sellerId, users.id))
    .where(and(eq(orders.riderId, riderId), sql`${orders.status} != 'cancelled'`))
    .orderBy(desc(orders.createdAt))

  return rows as OrderWithSeller[]
}
