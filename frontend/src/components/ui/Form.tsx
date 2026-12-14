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
          className="text-[12px] font-medium uppercase tracking-[0.08em] text-slate-400"
        >
          {label}
          {required && <span className="ml-1 text-civic-cyan">*</span>}
        </label>
        {hint && <span className="text-[11.5px] text-slate-500">{hint}</span>}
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
        <div className="text-[14px] font-medium text-[#141413]">{label}</div>
        {description && <div className="mt-0.5 text-[12.5px] leading-relaxed text-[#78716C]">{description}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'focus-ring relative h-[20px] w-[36px] shrink-0 rounded-full border transition-colors duration-200',
          checked
            ? 'border-[#0D9488] bg-[#0D9488]'
            : 'border-[#D4D1C7] bg-[#EFEDE7]',
          disabled && 'cursor-not-allowed opacity-40',
        )}
      >
        <span
          className={cn(
            'absolute top-1/2 h-[14px] w-[14px] -translate-y-1/2 rounded-full bg-white shadow-sm transition-all duration-200',
            checked ? 'left-[18px]' : 'left-[2px]',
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
        'inline-flex items-center gap-0.5 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] p-1',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'focus-ring rounded-full font-medium transition-all',
            size === 'sm' ? 'h-[30px] px-3.5 text-[12px]' : 'h-8 px-4 text-[13px]',
            value === option.value
              ? 'bg-[#141413] text-white shadow-sm'
              : 'text-[#57534E] hover:text-[#141413]',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}
