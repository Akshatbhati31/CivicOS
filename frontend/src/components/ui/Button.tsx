import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'subtle' | 'danger'
type ButtonSize = 'sm' | 'md' | 'lg' | 'icon'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  size?: ButtonSize
  loading?: boolean
  leadingIcon?: ReactNode
  trailingIcon?: ReactNode
}

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-civic-cyan text-[#04121B] shadow-[0_0_0_1px_rgba(56,189,248,0.5),0_8px_24px_-10px_rgba(56,189,248,0.65)] hover:bg-[#5CC9FA] active:bg-[#28AEE8]',
  secondary:
    'border border-white/[0.09] bg-white/[0.035] text-slate-200 hover:border-white/[0.16] hover:bg-white/[0.06] active:bg-white/[0.04]',
  ghost: 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100',
  subtle:
    'border border-civic-cyan/20 bg-civic-cyan/[0.07] text-civic-cyan hover:border-civic-cyan/35 hover:bg-civic-cyan/[0.11]',
  danger:
    'border border-civic-rose/25 bg-civic-rose/[0.09] text-civic-rose hover:border-civic-rose/40 hover:bg-civic-rose/[0.14]',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-md px-3 text-[11.5px]',
  md: 'h-9 gap-2 rounded-lg px-3.5 text-[12px]',
  lg: 'h-11 gap-2 rounded-lg px-5 text-[13px]',
  icon: 'h-8 w-8 rounded-lg',
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'secondary',
    size = 'md',
    loading = false,
    leadingIcon,
    trailingIcon,
    children,
    disabled,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      className={cn(
        'focus-ring inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-150 disabled:pointer-events-none disabled:opacity-40',
        variants[variant],
        sizes[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin" />
      ) : (
        leadingIcon && <span className="flex shrink-0 items-center">{leadingIcon}</span>
      )}
      {children}
      {!loading && trailingIcon && <span className="flex shrink-0 items-center">{trailingIcon}</span>}
    </button>
  )
})

export function IconButton({
  label,
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/[0.055] hover:text-slate-100',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
}
