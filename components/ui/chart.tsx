'use client'

import * as React from 'react'
import * as RechartsPrimitive from 'recharts'
import { cn } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* ChartConfig                                                         */
/* ------------------------------------------------------------------ */

export type ChartConfig = {
  [k in string]: {
    label?: React.ReactNode
    icon?: React.ComponentType
    color?: string
    theme?: Record<string, string>
  }
}

/* ------------------------------------------------------------------ */
/* Context                                                             */
/* ------------------------------------------------------------------ */

type ChartContextValue = { config: ChartConfig }
const ChartContext = React.createContext<ChartContextValue | null>(null)

function useChart() {
  const ctx = React.useContext(ChartContext)
  if (!ctx) throw new Error('useChart must be used within a ChartContainer')
  return ctx
}

/* ------------------------------------------------------------------ */
/* ChartContainer                                                      */
/* ------------------------------------------------------------------ */

function ChartContainer({
  id,
  className,
  children,
  config,
  ...props
}: React.ComponentProps<'div'> & {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>['children']
}) {
  const uid   = React.useId()
  const chartId = `chart-${id ?? uid.replace(/:/g, '')}`

  // Inject CSS variables for each colour defined in config
  const style = React.useMemo(() => {
    const vars: Record<string, string> = {}
    for (const [key, cfg] of Object.entries(config)) {
      if (cfg.color) vars[`--color-${key}`] = cfg.color
    }
    return vars
  }, [config])

  return (
    <ChartContext.Provider value={{ config }}>
      <div
        id={chartId}
        data-chart={chartId}
        className={cn('flex justify-center text-xs', className)}
        style={style as React.CSSProperties}
        {...props}
      >
        <RechartsPrimitive.ResponsiveContainer width="100%" height="100%">
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}

/* ------------------------------------------------------------------ */
/* ChartTooltip                                                        */
/* ------------------------------------------------------------------ */

const ChartTooltip = RechartsPrimitive.Tooltip

function ChartTooltipContent({
  active,
  payload,
  className,
  indicator = 'dot',
  hideLabel = false,
  label,
  formatter,
  color,
  nameKey,
}: {
  active?: boolean
  payload?: Array<{ name?: string; dataKey?: string; value?: unknown; color?: string; fill?: string }>
  label?: string
  className?: string
  indicator?: 'line' | 'dot' | 'dashed'
  hideLabel?: boolean
  nameKey?: string
  color?: string
  formatter?: (value: unknown, name: string, item: unknown, index: number) => React.ReactNode
}) {
  const { config } = useChart()

  if (!active || !payload?.length) return null

  const displayLabel = !hideLabel && label ? (
    <p className="mb-1.5 font-medium text-[#0B0B0D]">{String(label)}</p>
  ) : null

  return (
    <div className={cn(
      'border border-[#E9E9EA] bg-white px-3 py-2 shadow-sm text-xs',
      className,
    )}>
      {displayLabel}
      <div className="flex flex-col gap-1">
        {payload.map((item: any, index: number) => {
          const key   = nameKey ?? item.name ?? item.dataKey ?? 'value'
          const cfg   = config[key as string] ?? {}
          const col   = color ?? item.color ?? cfg.color ?? item.fill
          const val   = formatter
            ? formatter(item.value, String(key), item, index)
            : item.value

          return (
            <div key={index} className="flex items-center gap-2">
              {indicator === 'dot' && (
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ background: col }}
                />
              )}
              {indicator === 'line' && (
                <span className="h-px w-3 shrink-0" style={{ background: col }} />
              )}
              <span className="text-[#8D8E91]">{cfg.label ?? String(key)}</span>
              <span className="ml-auto font-medium text-[#0B0B0D] tabular-nums">
                {typeof val === 'number' ? val.toLocaleString() : String(val)}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* ChartLegend                                                         */
/* ------------------------------------------------------------------ */

const ChartLegend = RechartsPrimitive.Legend

function ChartLegendContent({
  className,
  payload,
  nameKey,
}: {
  className?: string
  payload?: Array<{ value: string; color?: string }>
  nameKey?: string
}) {
  const { config } = useChart()
  if (!payload?.length) return null

  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-4 pt-3', className)}>
      {payload.map((item) => {
        const key = nameKey ?? item.value
        const cfg = config[key] ?? {}
        return (
          <div key={key} className="flex items-center gap-1.5 text-xs text-[#8D8E91]">
            <span
              className="size-2 shrink-0 rounded-full"
              style={{ background: item.color ?? cfg.color }}
            />
            {cfg.label ?? key}
          </div>
        )
      })}
    </div>
  )
}

export {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
}
