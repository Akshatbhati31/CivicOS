import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { TrendPoint } from '@/data/types'
import { cn } from '@/lib/utils'

interface TooltipPayloadItem {
  dataKey?: string | number
  value?: number | string
  color?: string
  name?: string
}

function TrendTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
}) {
  if (!active || !payload?.length) return null
  return (
    <div className="min-w-[132px] rounded-lg border border-white/[0.11] bg-[#0b1420]/97 p-2.5 shadow-2xl backdrop-blur-xl">
      <p className="mb-2 font-mono text-[8px] uppercase tracking-[0.1em] text-slate-500">{label}</p>
      {payload.map((item) => (
        <div
          key={String(item.dataKey)}
          className="flex items-center justify-between gap-5 py-0.5 text-[10px]"
        >
          <span className="flex items-center gap-1.5 text-slate-500">
            <span className="h-1.5 w-1.5 rounded-sm" style={{ backgroundColor: item.color }} />
            {item.name}
          </span>
          <span className="num font-medium text-slate-200">{item.value}</span>
        </div>
      ))}
    </div>
  )
}

export function ReportsTrendChart({
  data,
  height = 208,
  showCritical = false,
  showResolved = true,
  className,
}: {
  data: TrendPoint[]
  height?: number
  showCritical?: boolean
  showResolved?: boolean
  className?: string
}) {
  return (
    <div className={cn('w-full', className)} style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 4, left: -20, bottom: 0 }}>
          <defs>
            <linearGradient id="reportedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity={0.2} />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="resolvedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#34D399" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#34D399" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="criticalFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FB7185" stopOpacity={0.18} />
              <stop offset="100%" stopColor="#FB7185" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="rgba(148,163,184,0.075)"
            strokeDasharray="2 5"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            interval={Math.max(Math.floor(data.length / 6) - 1, 0)}
            tick={{ fill: '#64748b', fontSize: 8.5, fontFamily: 'Geist Mono' }}
            dy={7}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: '#64748b', fontSize: 8.5, fontFamily: 'Geist Mono' }}
            allowDecimals={false}
            width={38}
          />
          <Tooltip
            content={<TrendTooltip />}
            cursor={{ stroke: 'rgba(148,163,184,0.16)', strokeDasharray: '3 4' }}
          />
          {showCritical && (
            <Area
              type="monotone"
              dataKey="critical"
              name="Critical"
              stroke="#FB7185"
              strokeWidth={1.1}
              fill="url(#criticalFill)"
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: '#FB7185' }}
            />
          )}
          <Area
            type="monotone"
            dataKey="reported"
            name="Reported"
            stroke="#38BDF8"
            strokeWidth={1.6}
            fill="url(#reportedFill)"
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0, fill: '#38BDF8' }}
          />
          {showResolved && (
            <Area
              type="monotone"
              dataKey="resolved"
              name="Resolved"
              stroke="#34D399"
              strokeWidth={1.2}
              strokeDasharray="3 3"
              fill="url(#resolvedFill)"
              dot={false}
              activeDot={{ r: 3, strokeWidth: 0, fill: '#34D399' }}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function MiniTrend({
  data,
  color = '#38BDF8',
  height = 48,
}: {
  data: TrendPoint[]
  color?: string
  height?: number
}) {
  return (
    <div style={{ height }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={`mini-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.22} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area
            type="monotone"
            dataKey="reported"
            stroke={color}
            strokeWidth={1.2}
            fill={`url(#mini-${color.replace('#', '')})`}
            dot={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
