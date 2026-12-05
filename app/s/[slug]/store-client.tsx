'use client'

import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  ArrowLeft, Briefcase, CheckCircle2, ChevronRight,
  Clock, Home, MapPin, Minus, Package,
  Plus, ReceiptText, ShoppingBag, Wallet, X,
} from 'lucide-react'

import { Field } from '@/components/auth/field'
import { Input } from '@/components/ui/input'
import { createOrder, getOrderStatus } from '@/lib/orders/actions'
import type { Product } from '@/lib/products/actions'
import type { Service } from '@/lib/services/actions'
import { fmtServicePrice, parseInclusions, DELIVERY_TYPE_LABELS } from '@/lib/services/constants'

/* ------------------------------------------------------------------ */
/* Constants                                                           */
/* ------------------------------------------------------------------ */

const DELIVERY_FEE_CENTS = 500

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

interface CartItem { product: Product; quantity: number }
type View = 'home' | 'catalogue' | 'checkout' | 'done'
type Tab  = 'home' | 'orders'

interface SellerInfo {
  id:            string
  businessName:  string | null
  logoDataUrl:   string | null
  pickupAddress: string | null
  category:      string | null
  instagram:     string | null
  tiktok:        string | null
}

interface LocalOrder {
  id:        string
  storeName: string
  items:     { name: string; qty: number }[]
  total:     number
  placedAt:  number
  phone:     string
  address:   string
  status:    string
}

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function fmt(cents: number) {
  return (cents / 100).toLocaleString('en-US', { style: 'currency', currency: 'USD' })
}

function greeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function fmtDate(ms: number) {
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/* ------------------------------------------------------------------ */
/* localStorage                                                        */
/* ------------------------------------------------------------------ */

function localOrdersKey(slug: string) { return `astra_orders_${slug}` }

function readLocalOrders(slug: string): LocalOrder[] {
  if (typeof window === 'undefined') return []
  try { return JSON.parse(localStorage.getItem(localOrdersKey(slug)) ?? '[]') }
  catch { return [] }
}

function saveLocalOrder(slug: string, order: LocalOrder) {
  if (typeof window === 'undefined') return
  const existing = readLocalOrders(slug)
  localStorage.setItem(localOrdersKey(slug), JSON.stringify([order, ...existing]))
}

/* ------------------------------------------------------------------ */
/* Nav                                                                 */
/* ------------------------------------------------------------------ */

const NAV_ITEMS: { id: Tab; icon: React.ElementType; label: string }[] = [
  { id: 'home',   icon: Home,        label: 'Home'   },
  { id: 'orders', icon: ReceiptText, label: 'Orders' },
]

/* ------------------------------------------------------------------ */
/* Status badge config                                                 */
/* ------------------------------------------------------------------ */

const STATUS_CFG: Record<string, { dot: string; label: string; detail: string }> = {
  pending:   { dot: 'bg-amber-400',   label: 'Order received',    detail: 'The seller has received your order and will confirm it shortly.'     },
  assigned:  { dot: 'bg-blue-400',    label: 'Order confirmed',   detail: 'The seller has accepted your order and is arranging delivery.'        },
  picked_up: { dot: 'bg-indigo-400',  label: 'On the way',        detail: 'Your order has been picked up and is heading to you.'                 },
  delivered: { dot: 'bg-emerald-500', label: 'Delivered',         detail: 'Your order has been delivered. Enjoy!'                               },
  cancelled: { dot: 'bg-[#C9CACD]',   label: 'Cancelled',         detail: 'This order was cancelled.'                                           },
}

/* ------------------------------------------------------------------ */
/* Cart panel (desktop right column)                                  */
/* ------------------------------------------------------------------ */

function CartPanel({
  cart,
  onAdd,
  onRemove,
  onCheckout,
  checkoutView = false,
  submitting = false,
}: {
  cart: CartItem[]
  onAdd: (p: Product) => void
  onRemove: (p: Product) => void
  onCheckout: () => void
  checkoutView?: boolean
  submitting?: boolean
}) {
  const subtotal  = cart.reduce((s, it) => s + it.product.price * it.quantity, 0)
  const total     = subtotal + DELIVERY_FEE_CENTS
  const cartCount = cart.reduce((s, it) => s + it.quantity, 0)

  return (
    <aside className="hidden lg:flex lg:w-72 lg:shrink-0 lg:flex-col lg:border-l lg:border-[#E9E9EA] lg:bg-white">
      <div className="sticky top-0 flex h-dvh flex-col">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E9E9EA] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag size={15} className="text-[#0B0B0D]" />
            <span className="text-sm font-semibold text-[#0B0B0D]">Your cart</span>
          </div>
          {cartCount > 0 && (
            <span className="grid size-5 place-items-center bg-[#0B0B0D] text-[10px] font-bold text-white">
              {cartCount}
            </span>
          )}
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto">
          {cart.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
              <ShoppingBag size={28} className="mb-3 text-[#E9E9EA]" />
              <p className="text-sm font-medium text-[#0B0B0D]">Cart is empty</p>
              <p className="mt-1 text-xs text-[#8D8E91]">Add items from the catalogue.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#E9E9EA]">
              {cart.map((it) => (
                <li key={it.product.id} className="flex items-start gap-3 px-5 py-4">
                  {/* Thumbnail */}
                  <div className="size-12 shrink-0 overflow-hidden border border-[#E9E9EA] bg-[#F7F7F8]">
                    {it.product.imageDataUrl
                      // eslint-disable-next-line @next/next/no-img-element
                      ? <img src={it.product.imageDataUrl} alt={it.product.name}
                          className="h-full w-full object-cover" />
                      : <div className="flex h-full items-center justify-center text-[#C9CACD]">
                          <Package size={14} />
                        </div>
                    }
                  </div>

                  {/* Name + price */}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#0B0B0D]">{it.product.name}</p>
                    <p className="mt-0.5 text-xs text-[#8D8E91]">
                      {it.product.price > 0 ? fmt(it.product.price) : 'Price at delivery'} each
                    </p>
                    {/* Stepper */}
                    <div className="mt-2 flex items-center gap-2">
                      <button type="button" onClick={() => onRemove(it.product)}
                        aria-label="Remove one"
                        className="grid size-6 place-items-center border border-[#E9E9EA] text-[#0B0B0D] hover:border-[#0B0B0D] transition">
                        <Minus size={10} />
                      </button>
                      <span className="w-5 text-center text-sm font-semibold text-[#0B0B0D]">
                        {it.quantity}
                      </span>
                      <button type="button" onClick={() => onAdd(it.product)}
                        aria-label="Add one"
                        className="grid size-6 place-items-center bg-[#0B0B0D] text-white hover:bg-[#3A3D44] transition">
                        <Plus size={10} />
                      </button>
                    </div>
                  </div>

                  {/* Line total */}
                  <p className="shrink-0 text-sm font-semibold text-[#0B0B0D]">
                    {it.product.price > 0 ? fmt(it.product.price * it.quantity) : '—'}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Totals + checkout */}
        {cart.length > 0 && (
          <div className="border-t border-[#E9E9EA] px-5 py-4">
            <div className="flex flex-col gap-1.5 text-sm">
              <div className="flex items-center justify-between text-[#8D8E91]">
                <span>Subtotal</span>
                <span>{fmt(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between text-[#8D8E91]">
                <span>Delivery fee</span>
                <span>{fmt(DELIVERY_FEE_CENTS)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between border-t border-[#E9E9EA] pt-2 font-semibold text-[#0B0B0D]">
                <span>Total</span>
                <span>{fmt(total)}</span>
              </div>
            </div>
            {checkoutView ? (
              <button type="submit" form="checkout-form" disabled={submitting ?? false}
                className="mt-4 flex w-full items-center justify-between bg-[#0B0B0D] px-4 py-3.5 text-sm font-medium text-white hover:bg-[#3A3D44] disabled:opacity-60 transition">
                <span>Proceed to payment</span>
                <ChevronRight size={15} />
              </button>
            ) : (
              <button type="button" onClick={onCheckout}
                className="mt-4 flex w-full items-center justify-between bg-[#0B0B0D] px-4 py-3.5 text-sm font-medium text-white hover:bg-[#3A3D44] transition">
                <span>Checkout</span>
                <ChevronRight size={15} />
              </button>
            )}
            <p className="mt-2 text-center text-[10px] text-[#C9CACD]">
              Cash on delivery · payment at doorstep
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}

/* ------------------------------------------------------------------ */
/* Sidebar (desktop left)                                             */
/* ------------------------------------------------------------------ */

function StoreSidebar({ seller, active, onTab, cartCount }: {
  seller: SellerInfo; active: Tab; onTab: (t: Tab) => void; cartCount: number
}) {
  const initials = (seller.businessName ?? 'S')[0]?.toUpperCase()

  return (
    <aside className="hidden lg:block lg:w-56 lg:shrink-0 lg:p-4">
      <div className="sticky top-4 flex h-[calc(100dvh-32px)] flex-col overflow-hidden border border-[#E9E9EA] bg-white shadow-sm">

        {/* Identity */}
        <div className="flex items-center gap-3 px-5 py-5">
          {seller.logoDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={seller.logoDataUrl} alt="" className="size-10 object-cover" />
          ) : (
            <div className="grid size-10 shrink-0 place-items-center border border-[#E9E9EA] bg-[#F7F7F8] text-sm font-bold text-[#0B0B0D]">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[#0B0B0D]">
              {seller.businessName ?? 'Store'}
            </p>
            {seller.category && (
              <p className="truncate text-xs text-[#8D8E91]">{seller.category}</p>
            )}
          </div>
        </div>

        <div className="mx-5 border-t border-[#E9E9EA]" />

        {/* Nav */}
        <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map(({ id, icon: Icon, label }) => {
            const isActive = active === id
            return (
              <button key={id} type="button" onClick={() => onTab(id)}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-[#0B0B0D] text-white'
                    : 'text-[#8D8E91] hover:bg-[#F7F7F8] hover:text-[#0B0B0D]'
                }`}>
                <Icon size={16} className="shrink-0" />
                <span>{label}</span>
                {id === 'orders' && cartCount > 0 && (
                  <span className="ml-auto grid size-5 place-items-center bg-[#0B0B0D] text-[10px] font-bold text-white">
                    {cartCount}
                  </span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="mx-5 border-t border-[#E9E9EA]" />

        {seller.pickupAddress && (
          <div className="px-5 py-4">
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-widest text-[#C9CACD]">Pickup location</p>
            <div className="flex items-start gap-1.5">
              <MapPin size={12} className="mt-0.5 shrink-0 text-[#8D8E91]" />
              <p className="text-xs text-[#8D8E91]">{seller.pickupAddress}</p>
            </div>
          </div>
        )}

        {seller.instagram && (
          <div className="border-t border-[#E9E9EA] px-5 py-3">
            <a href={`https://instagram.com/${seller.instagram.replace('@', '')}`}
              target="_blank" rel="noopener noreferrer"
              className="text-xs text-[#8D8E91] hover:text-[#0B0B0D] transition">
              @{seller.instagram.replace('@', '')}
            </a>
          </div>
        )}

        <div className="px-5 pb-4">
          <p className="text-[10px] text-[#C9CACD]">Powered by Astra</p>
        </div>
      </div>
    </aside>
  )
}

/* ------------------------------------------------------------------ */
/* Mobile bottom nav                                                   */
/* ------------------------------------------------------------------ */

function BottomNav({ active, onTab, cartCount }: {
  active: Tab; onTab: (t: Tab) => void; cartCount: number
}) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E9E9EA] bg-white lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="flex w-full">
        {NAV_ITEMS.map(({ id, icon: Icon, label }) => (
          <button key={id} type="button" onClick={() => onTab(id)}
            className={`relative flex min-w-0 flex-1 flex-col items-center justify-center gap-1 py-3 transition ${
              active === id ? 'text-[#0B0B0D]' : 'text-[#C9CACD]'
            }`}>
            <Icon size={20} strokeWidth={active === id ? 2.2 : 1.5} />
            <span className="text-[10px] font-medium capitalize tracking-wide leading-none">{label}</span>
            {id === 'orders' && cartCount > 0 && (
              <span className="absolute right-[calc(50%-14px)] top-2 grid size-4 place-items-center bg-[#0B0B0D] text-[9px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        ))}
      </div>
    </nav>
  )
}

/* ------------------------------------------------------------------ */
/* Shell — left sidebar | main | right cart panel                     */
/* ------------------------------------------------------------------ */

function StoreShell({
  seller, active, onTab, cart, onAdd, onRemove, onCheckout,
  checkoutView, submitting, children,
}: {
  seller:       SellerInfo
  active:       Tab
  onTab:        (t: Tab) => void
  cart:         CartItem[]
  onAdd:        (p: Product) => void
  onRemove:     (p: Product) => void
  onCheckout:   () => void
  checkoutView?: boolean
  submitting?:  boolean
  children:     React.ReactNode
}) {
  const cartCount = cart.reduce((s, it) => s + it.quantity, 0)
  return (
    <div className="flex min-h-dvh bg-[#F7F7F8]">
      <StoreSidebar seller={seller} active={active} onTab={onTab} cartCount={cartCount} />
      <div className="flex flex-1 flex-col min-w-0">{children}</div>
      <CartPanel cart={cart} onAdd={onAdd} onRemove={onRemove} onCheckout={onCheckout}
        checkoutView={checkoutView} submitting={submitting} />
      <BottomNav active={active} onTab={onTab} cartCount={cartCount} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Product detail sheet                                                */
/* ------------------------------------------------------------------ */

function ProductSheet({ product, qty, onAdd, onRemove, onClose }: {
  product: Product; qty: number
  onAdd: () => void; onRemove: () => void; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full max-w-lg bg-white shadow-2xl max-h-[85dvh] flex flex-col">
        <div className="flex justify-center pt-3 pb-1 lg:hidden">
          <div className="h-1 w-10 bg-[#E9E9EA]" />
        </div>
        <div className="flex items-center justify-between px-6 pt-4 pb-2 lg:pt-5">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#C9CACD]">Product</span>
          <button type="button" onClick={onClose}
            className="grid size-7 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {product.imageDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={product.imageDataUrl} alt={product.name}
              className="w-full object-cover" style={{ maxHeight: 260 }} />
          ) : (
            <div className="flex h-40 w-full items-center justify-center bg-[#F7F7F8] text-[#C9CACD]">
              <Package size={36} />
            </div>
          )}
          <div className="px-6 pt-5 pb-6">
            <h2 className="text-xl font-semibold text-[#0B0B0D] leading-snug">{product.name}</h2>
            <p className="mt-1 text-lg font-medium text-[#0B0B0D]">
              {product.price > 0 ? fmt(product.price) : 'Price at delivery'}
            </p>
            {product.description && (
              <p className="mt-4 text-sm text-[#3A3D44] leading-relaxed">{product.description}</p>
            )}
          </div>
        </div>
        <div className="border-t border-[#E9E9EA] px-6 py-4">
          {qty === 0 ? (
            <button type="button" onClick={onAdd}
              className="flex w-full items-center justify-center gap-2 bg-[#0B0B0D] py-3.5 text-sm font-medium text-white hover:bg-[#3A3D44] transition">
              <Plus size={16} /> Add to cart
            </button>
          ) : (
            <div className="flex items-center justify-between">
              <button type="button" onClick={onRemove}
                className="grid size-11 place-items-center border border-[#E9E9EA] text-[#0B0B0D] hover:border-[#0B0B0D] transition">
                <Minus size={16} />
              </button>
              <span className="text-lg font-semibold text-[#0B0B0D]">{qty}</span>
              <button type="button" onClick={onAdd}
                className="grid size-11 place-items-center bg-[#0B0B0D] text-white hover:bg-[#3A3D44] transition">
                <Plus size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Service detail sheet                                                */
/* ------------------------------------------------------------------ */

function ServiceSheet({ service, onBook, onClose }: {
  service: Service; onBook: () => void; onClose: () => void
}) {
  const inclusions    = parseInclusions(service.inclusions)
  const deliveryLabel = DELIVERY_TYPE_LABELS[service.deliveryType as keyof typeof DELIVERY_TYPE_LABELS] ?? service.deliveryType

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 lg:items-center"
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className="w-full max-w-lg bg-white shadow-2xl max-h-[85dvh] flex flex-col">
        <div className="flex justify-center pt-3 pb-1 lg:hidden">
          <div className="h-1 w-10 bg-[#E9E9EA]" />
        </div>
        <div className="flex items-center justify-between px-6 pt-4 pb-2 lg:pt-5">
          <span className="text-xs font-semibold uppercase tracking-widest text-[#C9CACD]">Service</span>
          <button type="button" onClick={onClose}
            className="grid size-7 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <X size={16} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">
          {service.imageDataUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={service.imageDataUrl} alt={service.name}
              className="w-full object-cover" style={{ maxHeight: 260 }} />
          ) : (
            <div className="flex h-40 w-full items-center justify-center bg-[#F7F7F8] text-[#C9CACD]">
              <Briefcase size={36} />
            </div>
          )}
          <div className="px-6 pt-5 pb-6">
            {service.category && (
              <p className="mb-1 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                {service.category}
              </p>
            )}
            <h2 className="text-xl font-semibold text-[#0B0B0D] leading-snug">{service.name}</h2>
            <p className="mt-1 text-lg font-medium text-[#0B0B0D]">{fmtServicePrice(service)}</p>
            {service.description && (
              <p className="mt-4 text-sm text-[#3A3D44] leading-relaxed">{service.description}</p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <span className="flex items-center gap-1.5 border border-[#E9E9EA] bg-[#F7F7F8] px-3 py-1.5 text-xs text-[#3A3D44]">
                <MapPin size={11} />{deliveryLabel}
              </span>
              {service.estimatedDuration && (
                <span className="flex items-center gap-1.5 border border-[#E9E9EA] bg-[#F7F7F8] px-3 py-1.5 text-xs text-[#3A3D44]">
                  <Clock size={11} />{service.estimatedDuration}
                </span>
              )}
              {service.serviceArea && (
                <span className="flex items-center gap-1.5 border border-[#E9E9EA] bg-[#F7F7F8] px-3 py-1.5 text-xs text-[#3A3D44]">
                  <MapPin size={11} />{service.serviceArea}
                </span>
              )}
            </div>
            {inclusions.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">
                  What&rsquo;s included
                </p>
                <ul className="flex flex-col gap-1.5">
                  {inclusions.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-[#3A3D44]">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#0B0B0D]" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
        <div className="border-t border-[#E9E9EA] px-6 py-4">
          <button type="button" onClick={onBook}
            className="flex w-full items-center justify-center gap-2 bg-[#0B0B0D] py-3.5 text-sm font-medium text-white hover:bg-[#3A3D44] transition">
            Enquire / book this service
          </button>
          <p className="mt-2 text-center text-xs text-[#8D8E91]">
            The seller will confirm your booking and get in touch.
          </p>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Product card                                                        */
/* ------------------------------------------------------------------ */

function ProductCard({ product, qty, onView, onAdd, onRemove }: {
  product: Product; qty: number
  onView: () => void; onAdd: () => void; onRemove: () => void
}) {
  return (
    <button type="button" onClick={onView}
      className="flex w-full gap-4 border border-[#E9E9EA] bg-white p-4 text-left hover:border-[#C9CACD] transition">
      <div className="size-20 shrink-0 overflow-hidden border border-[#E9E9EA] bg-[#F7F7F8]">
        {product.imageDataUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={product.imageDataUrl} alt={product.name} className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-[#C9CACD]"><Package size={22} /></div>
        }
      </div>
      <div className="flex flex-1 flex-col justify-between min-w-0">
        <div>
          <p className="font-semibold text-[#0B0B0D] leading-snug">{product.name}</p>
          {product.description && (
            <p className="mt-0.5 text-xs text-[#8D8E91] line-clamp-2">{product.description}</p>
          )}
        </div>
        <p className="mt-2 text-sm font-medium text-[#0B0B0D]">
          {product.price > 0 ? fmt(product.price) : 'Price at delivery'}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-2" onClick={(e) => e.stopPropagation()}>
        {qty > 0 ? (
          <>
            <button type="button" onClick={onRemove} aria-label="Remove"
              className="grid size-8 place-items-center border border-[#E9E9EA] text-[#0B0B0D] hover:border-[#0B0B0D] transition">
              <Minus size={12} />
            </button>
            <span className="w-5 text-center text-sm font-semibold text-[#0B0B0D]">{qty}</span>
            <button type="button" onClick={onAdd} aria-label="Add"
              className="grid size-8 place-items-center bg-[#0B0B0D] text-white hover:bg-[#3A3D44] transition">
              <Plus size={12} />
            </button>
          </>
        ) : (
          <button type="button" onClick={onAdd} aria-label="Add to cart"
            className="grid size-8 place-items-center bg-[#0B0B0D] text-white hover:bg-[#3A3D44] transition">
            <Plus size={12} />
          </button>
        )}
      </div>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Service card                                                        */
/* ------------------------------------------------------------------ */

function ServiceCard({ service, onView }: { service: Service; onView: () => void }) {
  return (
    <button type="button" onClick={onView}
      className="flex w-full gap-4 border border-[#E9E9EA] bg-white p-4 text-left hover:border-[#C9CACD] transition">
      <div className="size-20 shrink-0 overflow-hidden border border-[#E9E9EA] bg-[#F7F7F8]">
        {service.imageDataUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={service.imageDataUrl} alt={service.name} className="h-full w-full object-cover" />
          : <div className="flex h-full items-center justify-center text-[#C9CACD]"><Briefcase size={22} /></div>
        }
      </div>
      <div className="flex flex-1 flex-col justify-between min-w-0">
        <div>
          {service.category && (
            <p className="text-[10px] font-semibold uppercase tracking-widest text-[#8D8E91]">
              {service.category}
            </p>
          )}
          <p className="font-semibold text-[#0B0B0D] leading-snug">{service.name}</p>
          {service.description && (
            <p className="mt-0.5 text-xs text-[#8D8E91] line-clamp-2">{service.description}</p>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <p className="text-sm font-medium text-[#0B0B0D]">{fmtServicePrice(service)}</p>
          {service.estimatedDuration && (
            <span className="flex items-center gap-1 text-xs text-[#8D8E91]">
              <Clock size={11} />{service.estimatedDuration}
            </span>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center self-center">
        <ChevronRight size={16} className="text-[#C9CACD]" />
      </div>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Checkout schema                                                     */
/* ------------------------------------------------------------------ */

const checkoutSchema = z.object({
  customerName:    z.string().min(2, 'Enter your name'),
  customerPhone:   z.string().min(7, 'Enter your phone number'),
  deliveryAddress: z.string().min(5, 'Enter your delivery address'),
  note:            z.string().optional(),
})
type CheckoutValues = z.infer<typeof checkoutSchema>

/* ------------------------------------------------------------------ */
/* Payment modal                                                       */
/* ------------------------------------------------------------------ */

function PaymentModal({ total, onPay, onClose }: {
  total: number; onPay: () => void; onClose: () => void
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 lg:items-center">
      <div className="w-full max-w-md bg-white shadow-2xl">
        <div className="flex justify-center pt-3 pb-2 lg:hidden">
          <div className="h-1 w-10 bg-[#E9E9EA]" />
        </div>
        <div className="px-6 pb-8 pt-4">
          <div className="mb-6 flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#0B0B0D]">Choose payment</h2>
            <button type="button" onClick={onClose}
              className="grid size-7 place-items-center text-[#8D8E91] hover:text-[#0B0B0D] transition">
              <X size={16} />
            </button>
          </div>
          <div className="mb-5 border border-[#E9E9EA] bg-[#F7F7F8] px-5 py-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">Total due</p>
            <p className="mt-1 text-3xl font-light text-[#0B0B0D]">{fmt(total)}</p>
          </div>
          <div className="flex flex-col gap-2">
            {[
              { icon: <Wallet size={15} />, label: 'Credit / Debit card' },
              { icon: <span className="text-xs font-bold text-[#8D8E91]">M</span>, label: 'Mobile money' },
            ].map(({ icon, label }) => (
              <div key={label}
                className="flex items-center justify-between border border-[#E9E9EA] bg-[#F7F7F8] px-4 py-3.5 opacity-50 cursor-not-allowed">
                <div className="flex items-center gap-3">
                  <div className="grid size-8 place-items-center border border-[#E9E9EA] text-[#8D8E91]">{icon}</div>
                  <span className="text-sm text-[#3A3D44]">{label}</span>
                </div>
                <span className="text-xs text-[#C9CACD]">Coming soon</span>
              </div>
            ))}
            <button type="button" onClick={onPay}
              className="flex items-center justify-between border border-[#0B0B0D] bg-[#0B0B0D] px-4 py-3.5 text-white hover:bg-[#3A3D44] hover:border-[#3A3D44] transition">
              <div className="flex items-center gap-3">
                <div className="grid size-8 place-items-center border border-white/20 text-white">
                  <span className="text-xs font-bold">$</span>
                </div>
                <span className="text-sm font-medium">Cash on delivery</span>
              </div>
              <ChevronRight size={15} />
            </button>
          </div>
          <p className="mt-4 text-center text-xs text-[#C9CACD]">Online payment is coming soon.</p>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Main StoreClient                                                    */
/* ------------------------------------------------------------------ */

export function StoreClient({
  seller, products, services, slug,
}: {
  seller:   SellerInfo
  products: Product[]
  services: Service[]
  slug:     string
}) {
  const [cart, setCart]                       = useState<CartItem[]>([])
  const [view, setView]                       = useState<View>('home')
  const [tab, setTab]                         = useState<Tab>('home')
  const [catalogueTab, setCatalogueTab]       = useState<'products' | 'services'>('products')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [showPayment, setShowPayment]         = useState(false)
  const [doneOrderId, setDoneOrderId]         = useState('')
  const [donePhone, setDonePhone]             = useState('')
  const [serverError, setServerError]         = useState<string | null>(null)
  const [submitting, setSubmitting]           = useState(false)
  const [localOrders, setLocalOrders]         = useState<LocalOrder[]>([])

  useEffect(() => { setLocalOrders(readLocalOrders(slug)) }, [slug])

  /* Poll live status for any non-terminal local orders every 30 s */
  useEffect(() => {
    const poll = async () => {
      const current = readLocalOrders(slug)
      const active  = current.filter(o => o.status !== 'delivered' && o.status !== 'cancelled')
      if (!active.length) return
      const updated = await Promise.all(
        active.map(async o => {
          const res = await getOrderStatus(o.id)
          return res ? { ...o, status: res.status } : o
        })
      )
      const map = new Map(updated.map(o => [o.id, o]))
      const next = current.map(o => map.get(o.id) ?? o)
      localStorage.setItem(localOrdersKey(slug), JSON.stringify(next))
      setLocalOrders(next)
    }
    poll()
    const id = setInterval(poll, 30_000)
    return () => clearInterval(id)
  }, [slug])

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onBlur',
  })
  const { errors } = form.formState

  /* ---- Cart helpers ---- */
  const getQty = (id: string) => cart.find((x) => x.product.id === id)?.quantity ?? 0

  const addToCart = (product: Product) =>
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product.id === product.id)
      if (idx >= 0) return prev.map((x, i) => i === idx ? { ...x, quantity: x.quantity + 1 } : x)
      return [...prev, { product, quantity: 1 }]
    })

  const removeFromCart = (product: Product) =>
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product.id === product.id)
      if (idx < 0) return prev
      const item = prev[idx]
      if (item.quantity <= 1) return prev.filter((_, i) => i !== idx)
      return prev.map((x, i) => i === idx ? { ...x, quantity: x.quantity - 1 } : x)
    })

  const cartSubtotal = cart.reduce((s, it) => s + it.product.price * it.quantity, 0)
  const cartTotal    = cartSubtotal + DELIVERY_FEE_CENTS
  const cartCount    = cart.reduce((s, it) => s + it.quantity, 0)

  /* ---- Book a service ---- */
  const bookService = (service: Service) => {
    const asProduct: Product = {
      id: service.id, sellerId: service.sellerId, name: service.name,
      description: service.description, imageDataUrl: service.imageDataUrl,
      price: service.price, available: true, position: 0, createdAt: service.createdAt,
    }
    addToCart(asProduct)
    setSelectedService(null)
    setView('checkout')
    setTab('orders')
  }

  /* ---- Place order ---- */
  const placeOrder = async () => {
    setSubmitting(true)
    setServerError(null)
    const values = form.getValues()
    const res = await createOrder({
      sellerId: seller.id,
      customerName: values.customerName,
      customerPhone: values.customerPhone,
      deliveryAddress: values.deliveryAddress,
      note: values.note,
      items: cart.map((it) => ({
        productName: it.product.name,
        quantity:    it.quantity,
        unitPrice:   it.product.price,
      })),
    })
    setSubmitting(false)
    if (!res.ok) { setServerError(res.error); return }

    const localOrder: LocalOrder = {
      id:        res.order.id,
      storeName: seller.businessName ?? slug,
      items:     cart.map((it) => ({ name: it.product.name, qty: it.quantity })),
      total:     cartTotal,
      placedAt:  Date.now(),
      phone:     values.customerPhone,
      address:   values.deliveryAddress,
      status:    'pending',
    }
    saveLocalOrder(slug, localOrder)
    setLocalOrders((prev) => [localOrder, ...prev])
    setShowPayment(false)
    setDoneOrderId(res.order.id)
    setDonePhone(values.customerPhone)
    setCart([])
    form.reset()
    setView('done')
    setTab('home')
  }

  /* ---- Tab navigation ---- */
  const handleTab = (t: Tab) => {
    setTab(t)
    if (t === 'home') setView('home')
  }

  /* ---- Shared shell props ---- */
  const shellProps = {
    seller,
    cart,
    onAdd:      addToCart,
    onRemove:   removeFromCart,
    onCheckout: () => { setView('checkout'); setTab('orders') },
  }

  /* ============================================================ */
  /* DONE                                                         */
  /* ============================================================ */
  if (view === 'done') {
    return (
      <StoreShell {...shellProps} active="home" onTab={handleTab}>
        <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 pb-28 text-center lg:pb-12">
          <div className="mb-6 grid size-16 place-items-center border border-[#E9E9EA] bg-white shadow-sm">
            <CheckCircle2 size={28} className="text-emerald-500" />
          </div>
          <h2 className="text-xl font-semibold text-[#0B0B0D]">Order placed</h2>
          <p className="mt-3 max-w-xs text-sm text-[#8D8E91] leading-relaxed">
            Your order is confirmed and the seller will be in touch once it's on its way.
            {donePhone && (
              <> You&rsquo;ll be contacted on{' '}
                <span className="font-medium text-[#0B0B0D]">{donePhone}</span>.
              </>
            )}
          </p>
          {doneOrderId && (
            <p className="mt-3 text-xs text-[#C9CACD]">
              Reference:{' '}
              <span className="font-mono text-[#8D8E91]">{doneOrderId.slice(0, 8).toUpperCase()}</span>
            </p>
          )}
          <div className="mt-8 flex gap-3">
            <button type="button" onClick={() => { setView('home'); setTab('home') }}
              className="border border-[#E9E9EA] bg-white px-6 py-3 text-xs font-medium uppercase tracking-widest text-[#0B0B0D] hover:border-[#0B0B0D] transition">
              Back to store
            </button>
            <button type="button" onClick={() => { setView('home'); setTab('orders') }}
              className="border border-[#0B0B0D] bg-[#0B0B0D] px-6 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
              Track order
            </button>
          </div>
        </div>
      </StoreShell>
    )
  }

  /* ============================================================ */
  /* CHECKOUT                                                     */
  /* ============================================================ */
  if (view === 'checkout') {
    return (
      <StoreShell {...shellProps} active="orders" onTab={handleTab}
        checkoutView submitting={submitting}>
        <div className="flex items-center gap-3 border-b border-[#E9E9EA] bg-white px-4 py-4">
          <button type="button" onClick={() => setView('catalogue')}
            className="text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <ArrowLeft size={18} />
          </button>
          <h2 className="text-base font-semibold text-[#0B0B0D]">Checkout</h2>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pb-32 pt-5 lg:pb-8 lg:max-w-2xl">
          {/* Order summary — mobile only; desktop sees the right cart panel */}
          <div className="mb-6 border border-[#E9E9EA] bg-white px-5 py-4 lg:hidden">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">Order summary</p>
            <div className="flex flex-col gap-2">
              {cart.map((it) => (
                <div key={it.product.id} className="flex items-center justify-between gap-3 text-sm">
                  <span className="text-[#0B0B0D]">
                    {it.product.name}
                    <span className="ml-1 text-[#8D8E91]">× {it.quantity}</span>
                  </span>
                  <span className="font-medium text-[#0B0B0D]">
                    {it.product.price > 0 ? fmt(it.product.price * it.quantity) : '—'}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-[#E9E9EA] pt-2 text-sm text-[#8D8E91]">
                <span>Delivery fee</span><span>{fmt(DELIVERY_FEE_CENTS)}</span>
              </div>
              <div className="flex items-center justify-between border-t border-[#C9CACD] pt-2 text-sm font-semibold text-[#0B0B0D]">
                <span>Total</span><span>{fmt(cartTotal)}</span>
              </div>
            </div>
          </div>

          <form id="checkout-form"
            onSubmit={form.handleSubmit(() => setShowPayment(true))}
            className="flex flex-col gap-5" noValidate>
            {serverError && (
              <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {serverError}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Your name" htmlFor="customerName" error={errors.customerName?.message}>
                <Input id="customerName" autoComplete="name" placeholder="Amara Diallo"
                  aria-invalid={!!errors.customerName} {...form.register('customerName')} />
              </Field>
              <Field label="Phone number" htmlFor="customerPhone" error={errors.customerPhone?.message}>
                <Input id="customerPhone" type="tel" autoComplete="tel" placeholder="+233 55 000 0000"
                  aria-invalid={!!errors.customerPhone} {...form.register('customerPhone')} />
              </Field>
            </div>
            <Field label="Delivery address" htmlFor="deliveryAddress" error={errors.deliveryAddress?.message}>
              <Input id="deliveryAddress" autoComplete="street-address" placeholder="Street, city, area"
                aria-invalid={!!errors.deliveryAddress} {...form.register('deliveryAddress')} />
            </Field>
            <Field label="Note for rider" htmlFor="note" optional>
              <Input id="note" placeholder="Leave at the gate, ring twice…" {...form.register('note')} />
            </Field>

          </form>
        </div>

        {/* Mobile sticky button */}
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-[#E9E9EA] bg-white px-4 py-4 lg:hidden">
          <button type="submit" form="checkout-form" disabled={submitting}
            className="flex w-full items-center justify-between bg-[#0B0B0D] px-6 py-4 text-sm font-medium text-white hover:bg-[#3A3D44] disabled:opacity-60 transition">
            <span>{submitting ? 'Placing order…' : 'Proceed to payment'}</span>
            <span className="font-bold">{fmt(cartTotal)}</span>
          </button>
        </div>

        {showPayment && (
          <PaymentModal total={cartTotal} onPay={placeOrder} onClose={() => setShowPayment(false)} />
        )}
      </StoreShell>
    )
  }

  /* ============================================================ */
  /* CATALOGUE                                                    */
  /* ============================================================ */
  if (view === 'catalogue') {
    const hasProducts = products.length > 0
    const hasServices = services.length > 0
    const showTabs    = hasProducts && hasServices

    return (
      <StoreShell {...shellProps} active="orders" onTab={handleTab}>
        <div className="flex items-center gap-3 border-b border-[#E9E9EA] bg-white px-4 py-4">
          <button type="button" onClick={() => { setView('home'); setTab('home') }}
            className="text-[#8D8E91] hover:text-[#0B0B0D] transition">
            <ArrowLeft size={18} />
          </button>
          <h2 className="text-base font-semibold text-[#0B0B0D]">
            {seller.businessName ?? 'Store'}
          </h2>
        </div>

        {showTabs && (
          <div className="flex border-b border-[#E9E9EA] bg-white px-4">
            {(['products', 'services'] as const).map(t => (
              <button key={t} type="button" onClick={() => setCatalogueTab(t)}
                className={`px-5 py-3 text-xs font-semibold uppercase tracking-widest transition border-b-2 -mb-px ${
                  catalogueTab === t
                    ? 'border-[#0B0B0D] text-[#0B0B0D]'
                    : 'border-transparent text-[#C9CACD] hover:text-[#8D8E91]'
                }`}>
                {t === 'products' ? `Products (${products.length})` : `Services (${services.length})`}
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-24 lg:pb-8">
          {(catalogueTab === 'products' || !hasServices) && hasProducts ? (
            <div className="flex flex-col gap-2">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} qty={getQty(p.id)}
                  onView={() => setSelectedProduct(p)}
                  onAdd={() => addToCart(p)}
                  onRemove={() => removeFromCart(p)} />
              ))}
            </div>
          ) : (catalogueTab === 'services' || !hasProducts) && hasServices ? (
            <div className="flex flex-col gap-2">
              {services.map((s) => (
                <ServiceCard key={s.id} service={s} onView={() => setSelectedService(s)} />
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <Package size={28} className="mb-4 text-[#C9CACD]" />
              <p className="text-sm font-medium text-[#0B0B0D]">Nothing here yet</p>
              <p className="mt-1 text-sm text-[#8D8E91]">Check back soon.</p>
            </div>
          )}
        </div>

        {/* Mobile cart bar */}
        {cartCount > 0 && (
          <div className="fixed inset-x-0 bottom-16 z-30 px-4 pb-2 lg:hidden">
            <button type="button" onClick={() => setView('checkout')}
              className="flex w-full items-center justify-between bg-[#0B0B0D] px-5 py-4 text-sm font-medium text-white hover:bg-[#3A3D44] transition shadow-lg">
              <div className="flex items-center gap-2">
                <ShoppingBag size={16} />
                <span>{cartCount} item{cartCount !== 1 ? 's' : ''}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-bold">{fmt(cartTotal)}</span>
                <span className="text-xs text-white/60">incl. delivery</span>
              </div>
            </button>
          </div>
        )}

        {selectedProduct && (
          <ProductSheet product={selectedProduct} qty={getQty(selectedProduct.id)}
            onAdd={() => addToCart(selectedProduct)}
            onRemove={() => removeFromCart(selectedProduct)}
            onClose={() => setSelectedProduct(null)} />
        )}
        {selectedService && (
          <ServiceSheet service={selectedService}
            onBook={() => bookService(selectedService)}
            onClose={() => setSelectedService(null)} />
        )}
      </StoreShell>
    )
  }

  /* ============================================================ */
  /* HOME                                                         */
  /* ============================================================ */

  const showOrders = tab === 'orders'

  return (
    <StoreShell {...shellProps} active={tab} onTab={handleTab}>
      <div className="flex-1 overflow-y-auto px-5 pb-24 pt-6 lg:pb-8">

        {showOrders ? (
          <>
            <div className="mb-5">
              <h2 className="text-xl font-semibold text-[#0B0B0D]">Your orders</h2>
              <p className="mt-0.5 text-sm text-[#8D8E91]">
                Orders you&rsquo;ve placed at {seller.businessName ?? 'this store'}.
              </p>
            </div>
            {localOrders.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <ReceiptText size={28} className="mb-4 text-[#C9CACD]" />
                <p className="text-sm font-medium text-[#0B0B0D]">No orders yet</p>
                <p className="mt-1 text-sm text-[#8D8E91]">Your orders will appear here after you place one.</p>
                <button type="button"
                  onClick={() => { setView('catalogue'); setTab('orders') }}
                  className="mt-5 bg-[#0B0B0D] px-6 py-3 text-xs font-medium uppercase tracking-widest text-white hover:bg-[#3A3D44] transition">
                  Browse menu
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {localOrders.map((o) => {
                  const st = STATUS_CFG[o.status] ?? STATUS_CFG.pending
                  return (
                    <div key={o.id} className="border border-[#E9E9EA] bg-white px-4 py-4">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="font-mono text-xs text-[#8D8E91]">#{o.id.slice(0, 8).toUpperCase()}</span>
                        <span className="font-semibold text-[#0B0B0D]">{fmt(o.total)}</span>
                      </div>
                      <div className="mb-3 flex flex-col gap-1 text-xs text-[#8D8E91]">
                        {o.items.map((it) => <span key={it.name}>{it.name} × {it.qty}</span>)}
                      </div>
                      <div className="flex items-center justify-between border-t border-[#E9E9EA] pt-3">
                        <div className="flex flex-col gap-0.5">
                          <div className="flex items-center gap-2 text-xs">
                            <span className={`size-2 rounded-full ${st.dot}`} />
                            <span className="font-medium text-[#0B0B0D]">{st.label}</span>
                          </div>
                          <p className="pl-4 text-xs text-[#8D8E91]">{st.detail}</p>
                        </div>
                        <div className="flex items-center gap-1 text-xs text-[#C9CACD]">
                          <Clock size={11} />{fmtDate(o.placedAt)}
                        </div>
                      </div>
                      <div className="mt-2 flex items-center gap-1 text-xs text-[#C9CACD]">
                        <MapPin size={11} /><span className="truncate">{o.address}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Store hero */}
            <div className="mb-6 flex items-center gap-4">
              {seller.logoDataUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={seller.logoDataUrl} alt=""
                  className="size-14 shrink-0 object-cover border border-[#E9E9EA]" />
              ) : (
                <div className="grid size-14 shrink-0 place-items-center border border-[#E9E9EA] bg-white text-xl font-bold text-[#0B0B0D]">
                  {(seller.businessName ?? 'S')[0]?.toUpperCase()}
                </div>
              )}
              <div>
                <p className="text-xs text-[#8D8E91]">{greeting()}</p>
                <h1 className="text-xl font-semibold leading-tight text-[#0B0B0D]">
                  {seller.businessName ?? 'Welcome'}
                </h1>
                {seller.category && <p className="text-xs text-[#8D8E91]">{seller.category}</p>}
              </div>
            </div>

            {seller.pickupAddress && (
              <div className="mb-5 flex items-center gap-2 border border-[#E9E9EA] bg-white px-4 py-3">
                <MapPin size={13} className="shrink-0 text-[#8D8E91]" />
                <p className="text-xs text-[#8D8E91]">{seller.pickupAddress}</p>
              </div>
            )}

            <button type="button"
              onClick={() => { setView('catalogue'); setTab('orders') }}
              className="mb-6 flex w-full items-center justify-between bg-[#0B0B0D] px-5 py-4 text-sm font-medium text-white hover:bg-[#3A3D44] transition">
              <div className="flex items-center gap-2">
                <ShoppingBag size={16} />
                <span>
                  {products.length + services.length > 0
                    ? `Browse ${products.length + services.length} item${products.length + services.length !== 1 ? 's' : ''}`
                    : 'Browse menu'}
                </span>
              </div>
              <ChevronRight size={16} />
            </button>

            {products.length > 0 && (
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">Featured products</p>
                <div className="flex flex-col gap-2">
                  {products.slice(0, 3).map((p) => (
                    <ProductCard key={p.id} product={p} qty={getQty(p.id)}
                      onView={() => setSelectedProduct(p)}
                      onAdd={() => addToCart(p)}
                      onRemove={() => removeFromCart(p)} />
                  ))}
                  {products.length > 3 && (
                    <button type="button"
                      onClick={() => { setView('catalogue'); setTab('orders') }}
                      className="border border-[#E9E9EA] bg-white py-3 text-xs font-medium text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D] transition">
                      View all {products.length} products →
                    </button>
                  )}
                </div>
              </div>
            )}

            {services.length > 0 && (
              <div className="mb-6">
                <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">Services</p>
                <div className="flex flex-col gap-2">
                  {services.slice(0, 2).map((s) => (
                    <ServiceCard key={s.id} service={s} onView={() => setSelectedService(s)} />
                  ))}
                  {services.length > 2 && (
                    <button type="button"
                      onClick={() => { setView('catalogue'); setCatalogueTab('services'); setTab('orders') }}
                      className="border border-[#E9E9EA] bg-white py-3 text-xs font-medium text-[#8D8E91] hover:border-[#C9CACD] hover:text-[#0B0B0D] transition">
                      View all {services.length} services →
                    </button>
                  )}
                </div>
              </div>
            )}

            {localOrders.length > 0 && (
              <div className="mt-2">
                <div className="mb-3 flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#8D8E91]">Recent orders</p>
                  <button type="button" onClick={() => setTab('orders')}
                    className="text-xs text-[#C9CACD] hover:text-[#8D8E91] transition">View all</button>
                </div>
                <div className="flex flex-col gap-2">
                  {localOrders.slice(0, 2).map((o) => {
                    const st = STATUS_CFG[o.status] ?? STATUS_CFG.pending
                    return (
                      <div key={o.id}
                        className="flex items-center justify-between border border-[#E9E9EA] bg-white px-4 py-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0B0B0D]">#{o.id.slice(0, 8).toUpperCase()}</p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs">
                            <span className={`size-1.5 rounded-full ${st.dot}`} />
                            <span className="text-[#8D8E91]">{st.label}</span>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-[#0B0B0D]">{fmt(o.total)}</span>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Mobile cart bar on home view */}
      {cartCount > 0 && view === 'home' && (
        <div className="fixed inset-x-0 bottom-16 z-30 px-4 pb-2 lg:hidden">
          <button type="button" onClick={() => { setView('catalogue'); setTab('orders') }}
            className="flex w-full items-center justify-between bg-[#0B0B0D] px-5 py-3.5 text-sm font-medium text-white hover:bg-[#3A3D44] transition shadow-lg">
            <div className="flex items-center gap-2">
              <ShoppingBag size={15} /><span>{cartCount} in cart</span>
            </div>
            <span className="font-bold">{fmt(cartTotal)}</span>
          </button>
        </div>
      )}

      {selectedProduct && (
        <ProductSheet product={selectedProduct} qty={getQty(selectedProduct.id)}
          onAdd={() => addToCart(selectedProduct)}
          onRemove={() => removeFromCart(selectedProduct)}
          onClose={() => setSelectedProduct(null)} />
      )}
      {selectedService && (
        <ServiceSheet service={selectedService}
          onBook={() => bookService(selectedService)}
          onClose={() => setSelectedService(null)} />
      )}
    </StoreShell>
  )
}
