import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Field({
  label,
  htmlFor,
  hint,
  required,
  children,
  className,
}: {
  label: string
  htmlFor?: string
  hint?: string
  required?: boolean
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={htmlFor}
          className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-slate-500"
        >
          {label}
          {required && <span className="ml-1 text-civic-cyan/70">*</span>}
        </label>
        {hint && <span className="text-[9.5px] text-slate-600">{hint}</span>}
      </div>
      {children}
    </div>
  )
}

export function Toggle({
  checked,
  onChange,
  label,
  description,
  disabled,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
  description?: string
  disabled?: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div>
        <div className="text-[12px] font-medium text-slate-200">{label}</div>
        {description && <div className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'focus-ring relative h-[19px] w-[34px] shrink-0 rounded-full border transition-colors duration-200',
          checked
            ? 'border-civic-cyan/40 bg-civic-cyan/25'
            : 'border-white/[0.1] bg-white/[0.045]',
          disabled && 'cursor-not-allowed opacity-40',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 h-[13px] w-[13px] -translate-y-1/2 rounded-full transition-all duration-200',
            checked
              ? 'left-[17px] bg-civic-cyan shadow-[0_0_8px_rgba(56,189,248,0.6)]'
              : 'left-[2px] bg-slate-500',
          )}
        />
      </button>
    </div>
  )
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'sm',
  className,
}: {
  options: Array<{ value: T; label: string }>
  value: T
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  className?: string
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-md border border-white/[0.07] bg-ink-950/50 p-0.5',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'focus-ring rounded-[5px] font-medium transition-all',
            size === 'sm' ? 'h-[24px] px-2 text-[9.5px]' : 'h-7 px-3 text-[11px]',
            value === option.value
              ? 'bg-white/[0.085] text-slate-100 shadow-sm'
              : 'text-slate-500 hover:text-slate-300',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
