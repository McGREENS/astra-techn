'use client'

import {
  Area, AreaChart, Bar, BarChart, CartesianGrid,
  Cell, Pie, PieChart, Label,
  XAxis, YAxis, ResponsiveContainer, Tooltip, Legend,
} from 'recharts'
import {
  ChartContainer, ChartTooltip, ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart'
import type { DailyDeliveryCount, RiderPerformance } from '@/lib/company/actions'

function shortDay(iso: string) {
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-US', { weekday: 'short' })
}

/* ------------------------------------------------------------------ */
/* Deliveries over last 7 days — area chart                           */
/* ------------------------------------------------------------------ */

const areaConfig = {
  deliveries: { label: 'Deliveries', color: 'var(--chart-1)' },
} satisfies ChartConfig

export function CompanyDeliveriesChart({ data }: { data: DailyDeliveryCount[] }) {
  const chartData = data.map(d => ({ day: shortDay(d.date), deliveries: d.deliveries }))
  const hasData   = chartData.some(d => d.deliveries > 0)

  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="border-b border-[#E9E9EA] px-5 py-4">
        <p className="font-medium text-[#0B0B0D]">Deliveries — last 7 days</p>
        <p className="mt-0.5 text-xs text-[#8D8E91]">Completed deliveries per day</p>
      </div>
      <div className="px-2 py-4">
        {!hasData ? (
          <div className="flex h-40 items-center justify-center text-sm text-[#C9CACD]">
            No deliveries yet
          </div>
        ) : (
          <div style={{ height: 160 }}>
            <ChartContainer config={areaConfig} className="h-full w-full">
              <AreaChart data={chartData} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="deliveries-fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="var(--color-deliveries)" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="var(--color-deliveries)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="#E9E9EA" />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tickMargin={8}
                  tick={{ fill: '#8D8E91', fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} allowDecimals={false}
                  tick={{ fill: '#8D8E91', fontSize: 11 }} />
                <ChartTooltip cursor={{ stroke: '#E9E9EA' }}
                  content={<ChartTooltipContent indicator="dot" />} />
                <Area dataKey="deliveries" type="monotone"
                  fill="url(#deliveries-fill)"
                  stroke="var(--color-deliveries)" strokeWidth={2}
                  dot={{ r: 3, fill: 'var(--color-deliveries)', strokeWidth: 2, stroke: '#fff' }}
                  activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
              </AreaChart>
            </ChartContainer>
          </div>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Status breakdown — donut                                           */
/* ------------------------------------------------------------------ */

const STATUS_COLORS: Record<string, string> = {
  delivered:  'var(--chart-1)',
  inProgress: 'var(--chart-2)',
  pending:    'var(--chart-3)',
  cancelled:  'var(--chart-4)',
}

const statusConfig = {
  delivered:  { label: 'Delivered',   color: 'var(--chart-1)' },
  inProgress: { label: 'In progress', color: 'var(--chart-2)' },
  pending:    { label: 'Pending',     color: 'var(--chart-3)' },
  cancelled:  { label: 'Cancelled',   color: 'var(--chart-4)' },
} satisfies ChartConfig

export function CompanyStatusDonut({ stats }: {
  stats: {
    totalDeliveries: number
    inProgress:      number
    deliveredToday:  number
    totalRiders:     number
  }
  total: number
}) {
  const data = [
    { name: 'delivered',  value: stats.totalDeliveries, fill: STATUS_COLORS.delivered  },
    { name: 'inProgress', value: stats.inProgress,      fill: STATUS_COLORS.inProgress },
  ].filter(d => d.value > 0)

  const total = stats.totalDeliveries + stats.inProgress

  if (total === 0) {
    return (
      <div className="border border-[#E9E9EA] bg-white">
        <div className="border-b border-[#E9E9EA] px-5 py-4">
          <p className="font-medium text-[#0B0B0D]">Delivery breakdown</p>
          <p className="mt-0.5 text-xs text-[#8D8E91]">By status</p>
        </div>
        <div className="flex h-48 items-center justify-center text-sm text-[#C9CACD]">
          No deliveries yet
        </div>
      </div>
    )
  }

  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="border-b border-[#E9E9EA] px-5 py-4">
        <p className="font-medium text-[#0B0B0D]">Delivery breakdown</p>
        <p className="mt-0.5 text-xs text-[#8D8E91]">By status</p>
      </div>
      <div className="px-5 py-4">
        <div style={{ height: 176 }}>
          <ChartContainer config={statusConfig} className="mx-auto h-full w-full max-w-[200px]">
            <PieChart>
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    className="min-w-36"
                    formatter={(value, name) => (
                      <div className="flex w-full items-center justify-between gap-4">
                        <div className="flex items-center gap-1.5">
                          <span className="size-2 shrink-0 rounded-full"
                            style={{ background: STATUS_COLORS[name as string] }} />
                          <span className="text-[#8D8E91]">
                            {statusConfig[name as keyof typeof statusConfig]?.label ?? name}
                          </span>
                        </div>
                        <span className="font-medium text-[#0B0B0D] tabular-nums">{String(value)}</span>
                      </div>
                    )}
                  />
                }
              />
              <Pie data={data} dataKey="value" nameKey="name"
                innerRadius={50} outerRadius={72} paddingAngle={3}
                strokeWidth={2} stroke="#fff">
                {data.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                <Label
                  content={({ viewBox }) => {
                    if (!viewBox || !('cx' in viewBox)) return null
                    return (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={viewBox.cy}
                          style={{ fill: '#0B0B0D', fontSize: 22, fontWeight: 300 }}>
                          {total}
                        </tspan>
                        <tspan x={viewBox.cx} y={(viewBox.cy ?? 0) + 18}
                          style={{ fill: '#8D8E91', fontSize: 10 }}>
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
        <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5">
          {data.map(d => (
            <div key={d.name} className="flex items-center gap-1.5 text-xs text-[#8D8E91]">
              <span className="size-2 shrink-0 rounded-full" style={{ background: d.fill }} />
              <span>{statusConfig[d.name as keyof typeof statusConfig]?.label ?? d.name}</span>
              <span className="ml-auto font-medium text-[#0B0B0D]">{d.value}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Rider performance — horizontal bar chart                           */
/* ------------------------------------------------------------------ */

const riderConfig = {
  delivered:  { label: 'Delivered',   color: 'var(--chart-1)' },
  inProgress: { label: 'In progress', color: 'var(--chart-2)' },
} satisfies ChartConfig

export function RiderPerformanceChart({ data }: { data: RiderPerformance[] }) {
  if (data.length === 0) {
    return (
      <div className="border border-[#E9E9EA] bg-white">
        <div className="border-b border-[#E9E9EA] px-5 py-4">
          <p className="font-medium text-[#0B0B0D]">Rider performance</p>
          <p className="mt-0.5 text-xs text-[#8D8E91]">Deliveries per rider</p>
        </div>
        <div className="flex h-48 items-center justify-center text-sm text-[#C9CACD]">
          No delivery data yet
        </div>
      </div>
    )
  }

  return (
    <div className="border border-[#E9E9EA] bg-white">
      <div className="border-b border-[#E9E9EA] px-5 py-4">
        <p className="font-medium text-[#0B0B0D]">Rider performance</p>
        <p className="mt-0.5 text-xs text-[#8D8E91]">Total deliveries per rider</p>
      </div>
      <div className="px-2 py-4">
        <div style={{ height: Math.max(160, data.length * 44) }}>
          <ChartContainer config={riderConfig} className="h-full w-full">
            <BarChart data={data} layout="vertical"
              margin={{ top: 0, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid horizontal={false} strokeDasharray="3 3" stroke="#E9E9EA" />
              <XAxis type="number" tickLine={false} axisLine={false}
                tick={{ fill: '#8D8E91', fontSize: 11 }} allowDecimals={false} />
              <YAxis type="category" dataKey="name" tickLine={false} axisLine={false}
                tick={{ fill: '#8D8E91', fontSize: 11 }} width={60} />
              <ChartTooltip
                cursor={{ fill: '#F9F9FA' }}
                content={<ChartTooltipContent />} />
              <Bar dataKey="delivered"  fill="var(--color-delivered)"
                radius={[0, 2, 2, 0]} maxBarSize={16} />
              <Bar dataKey="inProgress" fill="var(--color-inProgress)"
                radius={[0, 2, 2, 0]} maxBarSize={16} />
            </BarChart>
          </ChartContainer>
        </div>
        <div className="mt-3 flex items-center gap-4 justify-center">
          {(['delivered', 'inProgress'] as const).map(k => (
            <div key={k} className="flex items-center gap-1.5 text-xs text-[#8D8E91]">
              <span className="size-2 rounded-full" style={{ background: STATUS_COLORS[k] }} />
              {riderConfig[k].label}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
