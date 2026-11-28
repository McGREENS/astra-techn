'use client'

import { CSSProperties } from 'react'
import {
  Area, AreaChart, CartesianGrid,
  Cell, Pie, PieChart, Label,
  XAxis, YAxis, ResponsiveContainer,
  Tooltip,
} from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { DailyOrderCount } from '@/lib/orders/actions'
import type { OrderStats } from '@/lib/orders/actions'

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function shortDay(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })
}

/* ------------------------------------------------------------------ */
/* Orders area chart — last 7 days                                    */
/* ------------------------------------------------------------------ */

const areaConfig = {
  orders: {
    label: 'Orders',
    color: 'var(--chart-1)',
  },
} satisfies ChartConfig

export function OrdersAreaChart({ data }: { data: DailyOrderCount[] }) {
  const chartData = data.map(d => ({ day: shortDay(d.date), orders: d.orders }))
  const hasData   = chartData.some(d => d.orders > 0)

  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="border-b border-[#E9E9EA] px-5 py-4">
        <p className="font-medium text-[#0B0B0D]">Orders — last 7 days</p>
        <p className="mt-0.5 text-xs text-[#8D8E91]">Daily order volume</p>
      </div>
      <div className="px-2 py-4">
        {!hasData ? (
          <div className="flex h-40 items-center justify-center text-sm text-[#C9CACD]">
            No orders yet
          </div>
        ) : (
          <div style={{ height: 160 }}>
            <ChartContainer config={areaConfig} className="h-full w-full">
              <AreaChart data={chartData} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
              <defs>
                <linearGradient id="orders-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="var(--color-orders)" stopOpacity={0.25} />
                  <stop offset="95%" stopColor="var(--color-orders)" stopOpacity={0}    />
                </linearGradient>
                <filter id="orders-glow" x="-10%" y="-20%" width="120%" height="140%">
                  <feGaussianBlur stdDeviation="3" result="blur" />
                  <feComposite in="SourceGraphic" in2="blur" operator="over" />
                </filter>
              </defs>
              <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E9E9EA" />
              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                tick={{ fill: '#8D8E91', fontSize: 11 }}
              />
              <YAxis
                tickLine={false}
                axisLine={false}
                tick={{ fill: '#8D8E91', fontSize: 11 }}
                allowDecimals={false}
              />
              <ChartTooltip
                cursor={{ stroke: '#E9E9EA' }}
                content={<ChartTooltipContent indicator="dot" />}
              />
              <Area
                dataKey="orders"
                type="monotone"
                fill="url(#orders-fill)"
                stroke="var(--color-orders)"
                strokeWidth={2}
                filter="url(#orders-glow)"
                dot={{ r: 3, fill: 'var(--color-orders)', strokeWidth: 2, stroke: '#fff' }}
                activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
              />
            </AreaChart>
          </ChartContainer>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Order status donut chart                                            */
/* ------------------------------------------------------------------ */

const STATUS_COLORS: Record<string, string> = {
  delivered: 'var(--chart-1)',
  active:    'var(--chart-2)',
  pending:   'var(--chart-3)',
  cancelled: 'var(--chart-4)',
}

const statusConfig = {
  delivered: { label: 'Delivered', color: 'var(--chart-1)' },
  active:    { label: 'Active',    color: 'var(--chart-2)' },
  pending:   { label: 'Pending',   color: 'var(--chart-3)' },
  cancelled: { label: 'Cancelled', color: 'var(--chart-4)' },
} satisfies ChartConfig

export function OrderStatusDonut({ stats }: { stats: OrderStats }) {
  const data = [
    { name: 'delivered', value: stats.delivered, fill: STATUS_COLORS.delivered },
    { name: 'active',    value: stats.active,    fill: STATUS_COLORS.active    },
    { name: 'pending',   value: stats.pending,   fill: STATUS_COLORS.pending   },
    { name: 'cancelled', value: stats.cancelled, fill: STATUS_COLORS.cancelled },
  ].filter(d => d.value > 0)

  const total = stats.total

  if (total === 0) {
    return (
      <div className="border border-[#E9E9EA] bg-white">
        <div className="border-b border-[#E9E9EA] px-5 py-4">
          <p className="font-medium text-[#0B0B0D]">Order breakdown</p>
          <p className="mt-0.5 text-xs text-[#8D8E91]">By status</p>
        </div>
        <div className="flex h-48 items-center justify-center text-sm text-[#C9CACD]">
          No orders yet
        </div>
      </div>
    )
  }

  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="border-b border-[#E9E9EA] px-5 py-4">
        <p className="font-medium text-[#0B0B0D]">Order breakdown</p>
        <p className="mt-0.5 text-xs text-[#8D8E91]">By status</p>
      </div>
      <div className="px-5 py-4">
        <div style={{ height: 176 }}>
          <ChartContainer config={statusConfig} className="mx-auto h-full w-full max-w-[200px]">
          <PieChart>
            <defs>
              <filter id="donut-shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="4" stdDeviation="4" floodOpacity="0.15" />
              </filter>
            </defs>
            <ChartTooltip
              content={
                <ChartTooltipContent
                  className="min-w-36"
                  formatter={(value, name) => (
                    <div className="flex w-full items-center justify-between gap-4">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="size-2 shrink-0 rounded-full"
                          style={{ background: STATUS_COLORS[name as string] }}
                        />
                        <span className="text-[#8D8E91]">
                          {statusConfig[name as keyof typeof statusConfig]?.label ?? name}
                        </span>
                      </div>
                      <span className="font-medium text-[#0B0B0D] tabular-nums">
                        {Number(value).toLocaleString()}
                      </span>
                    </div>
                  )}
                />
              }
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={50}
              outerRadius={72}
              paddingAngle={3}
              strokeWidth={2}
              stroke="#fff"
              style={{ filter: 'url(#donut-shadow)' }}
            >
              {data.map((entry, i) => (
                <Cell key={i} fill={entry.fill} />
              ))}
              <Label
                content={({ viewBox }) => {
                  if (!viewBox || !('cx' in viewBox)) return null
                  return (
                    <text
                      x={viewBox.cx}
                      y={viewBox.cy}
                      textAnchor="middle"
                      dominantBaseline="middle"
                    >
                      <tspan
                        x={viewBox.cx}
                        y={viewBox.cy}
                        style={{ fill: '#0B0B0D', fontSize: 22, fontWeight: 300 }}
                      >
                        {total}
                      </tspan>
                      <tspan
                        x={viewBox.cx}
                        y={(viewBox.cy ?? 0) + 18}
                        style={{ fill: '#8D8E91', fontSize: 10 }}
                      >
                        total
                      </tspan>
                    </text>
                  )
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
        </div>

        {/* Legend */}
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
          {data.map(d => (
            <div key={d.name} className="flex items-center gap-1.5 text-xs text-[#8D8E91]">
              <span className="size-2 shrink-0 rounded-full" style={{ background: d.fill }} />
              <span className="capitalize">{statusConfig[d.name as keyof typeof statusConfig]?.label ?? d.name}</span>
              <span className="ml-auto font-medium text-[#0B0B0D]">{d.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
