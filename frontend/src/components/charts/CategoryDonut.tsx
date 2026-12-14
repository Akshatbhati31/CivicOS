import { useState } from 'react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { cn } from '@/lib/utils'

interface CategoryDatum {
  label: string
  value: number
  color: string
}

interface PieTooltipItem {
  name?: string
  value?: number | string
  payload?: CategoryDatum
}

function DonutTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: PieTooltipItem[]
}) {
  if (!active || !payload?.length) return null
  const item = payload[0]
  return (
    <div className="rounded-xl border border-[#E6E4DD] bg-white/95 px-3 py-2.5 shadow-panel backdrop-blur-xl">
      <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#78716C]">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.payload?.color }} />
        {item.name}
      </div>
      <div className="num mt-1 text-[16px] font-semibold text-[#141413]">{item.value}</div>
    </div>
  )
}

export function CategoryDonut({
  data,
  total,
  size = 176,
  className,
}: {
  data: CategoryDatum[]
  total?: number
  size?: number
  className?: string
}) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const active = activeIndex !== null ? data[activeIndex] : null
  const sum = total ?? data.reduce((accumulator, item) => accumulator + item.value, 0)

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey="value"
            nameKey="label"
            cx="50%"
            cy="50%"
            innerRadius={size * 0.3}
            outerRadius={size * 0.42}
            paddingAngle={2}
            stroke="none"
            onMouseEnter={(_, index) => setActiveIndex(index)}
            onMouseLeave={() => setActiveIndex(null)}
          >
            {data.map((entry) => (
              <Cell
                key={entry.label}
                fill={entry.color}
                opacity={activeIndex === null || active?.label === entry.label ? 1 : 0.32}
                style={{ outline: 'none', transition: 'opacity 160ms ease' }}
              />
            ))}
          </Pie>
          <Tooltip content={<DonutTooltip />} />
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[28px] font-bold leading-none text-[#141413] sm:text-[32px]">
          {active ? active.value : sum}
        </span>
        <span className="mt-1.5 max-w-[100px] truncate font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#78716C]">
          {active ? active.label : 'Total'}
        </span>
      </div>
      <span className="pointer-events-none absolute inset-[17%] rounded-full border border-[#E6E4DD]" />
    </div>
  )
}
