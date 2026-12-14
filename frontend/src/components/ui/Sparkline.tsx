import { useId } from 'react'

export function Sparkline({
  data,
  color = '#38BDF8',
  width = 92,
  height = 28,
  fill = true,
  strokeWidth = 1.3,
  className,
}: {
  data: number[]
  color?: string
  width?: number
  height?: number
  fill?: boolean
  strokeWidth?: number
  className?: string
}) {
  const id = useId().replaceAll(':', '')
  if (data.length < 2) return null
  const min = Math.min(...data)
  const max = Math.max(...data)
  const range = max - min || 1
  const padding = 2
  const points = data.map((value, index) => {
    const x = padding + (index / (data.length - 1)) * (width - padding * 2)
    const y = height - padding - ((value - min) / range) * (height - padding * 2)
    return [x, y] as const
  })
  const path = points
    .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    .join(' ')
  const area = `${path} L${points[points.length - 1][0]},${height} L${points[0][0]},${height} Z`

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={area} fill={`url(#spark-${id})`} />}
      <path
        d={path}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function MicroBars({
  data,
  color = '#38BDF8',
  height = 22,
  className,
}: {
  data: number[]
  color?: string
  height?: number
  className?: string
}) {
  const max = Math.max(...data, 1)
  return (
    <div className={className} style={{ height }} aria-hidden="true">
      <div className="flex h-full items-end gap-[2px]">
        {data.map((value, index) => (
          <span
            key={`${index}-${value}`}
            className="w-[2px] rounded-t-[1px]"
            style={{
              height: `${Math.max(12, (value / max) * 100)}%`,
              backgroundColor: color,
              opacity: 0.24 + (index / data.length) * 0.64,
            }}
          />
        ))}
      </div>
    </div>
  )
}
