import { cn } from '@/lib/utils'

export function CivicMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={cn('shrink-0', className)}
      aria-hidden="true"
    >
      <path
        d="M16 2.8 27.4 9.4v13.2L16 29.2 4.6 22.6V9.4L16 2.8Z"
        stroke="currentColor"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
      <path
        d="M16 7.1 23.7 11.5v9L16 24.9l-7.7-4.4v-9L16 7.1Z"
        stroke="currentColor"
        strokeOpacity="0.46"
        strokeWidth="0.8"
      />
      <path
        d="M19.9 12.4a5.2 5.2 0 1 0 .1 7.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="21.7" cy="11.1" r="1.25" fill="currentColor" />
      <path
        d="M16 2.8v4.3M27.4 9.4l-3.7 2.1M27.4 22.6l-3.7-2.1M16 29.2v-4.3M4.6 22.6l3.7-2.1M4.6 9.4l3.7 2.1"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="0.8"
      />
    </svg>
  )
}

export function Logo({
  className,
  compact = false,
  markOnly = false,
}: {
  className?: string
  compact?: boolean
  markOnly?: boolean
}) {
  return (
    <div className={cn('flex items-center gap-2.5 text-civic-cyan', className)}>
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-civic-cyan/20 blur-md" />
        <CivicMark className="relative" size={compact ? 25 : 29} />
      </div>
      {!markOnly && (
        <div className="flex flex-col">
          <div className="flex items-baseline leading-none tracking-[-0.04em]">
            <span className="text-[17px] font-semibold text-slate-50">Civic</span>
            <span className="text-[17px] font-semibold text-civic-cyan">OS</span>
          </div>
          {!compact && (
            <span className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.23em] text-slate-500">
              City Intelligence
            </span>
          )}
        </div>
      )}
    </div>
  )
}
