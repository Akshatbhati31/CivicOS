import { cn } from '@/lib/utils'

export function ScoreRing({
  value,
  size = 64,
  strokeWidth = 4,
  color = '#38BDF8',
  label,
  className,
}: {
  value: number
  size?: number
  strokeWidth?: number
  color?: string
  label?: string
  className?: string
}) {
  const radius = (size - strokeWidth * 2) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(Math.max(value, 0), 100) / 100) * circumference

  return (
    <div className={cn('relative grid shrink-0 place-items-center', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(148,163,184,0.1)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-[stroke-dashoffset] duration-700 ease-out"
          style={{ filter: `drop-shadow(0 0 4px ${color}40)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="num text-[13px] font-medium leading-none text-slate-100">{value}</span>
        {label && <span className="mt-1 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-600">{label}</span>}
      </div>
    </div>
  )
}

export function MeterBar({
  value,
  max = 100,
  color = '#38BDF8',
  className,
  height = 4,
}: {
  value: number
  max?: number
  color?: string
  className?: string
  height?: number
}) {
  const percentage = Math.min(Math.max((value / max) * 100, 0), 100)
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-white/[0.06]', className)}
      style={{ height }}
      role="progressbar"
      aria-valuenow={Math.round(percentage)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-[width] duration-500 ease-out"
        style={{
          width: `${percentage}%`,
          backgroundColor: color,
          boxShadow: `0 0 7px ${color}40`,
        }}
      />
    </div>
  )
}
