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
    'bg-[#141413] text-[#FAF9F6] shadow-[0_6px_18px_-8px_rgba(20,20,19,0.5)] hover:bg-[#0D9488] hover:text-white active:scale-[0.985]',
  secondary:
    'border border-[#E6E4DD] bg-white text-[#141413] shadow-[0_1px_2px_rgba(20,20,19,0.03)] hover:border-[#D4D1C7] hover:bg-[#FAF9F6] active:scale-[0.985]',
  ghost:
    'text-[#57534E] hover:bg-[#EFEDE7] hover:text-[#141413] active:scale-[0.985]',
  subtle:
    'border border-[#0D9488]/25 bg-[#0D9488]/[0.08] text-[#0F766E] hover:border-[#0D9488]/45 hover:bg-[#0D9488]/[0.14] active:scale-[0.985]',
  danger:
    'border border-[#E11D48]/25 bg-[#E11D48]/[0.07] text-[#BE123C] hover:border-[#E11D48]/45 hover:bg-[#E11D48]/[0.14] active:scale-[0.985]',
}

const sizes: Record<ButtonSize, string> = {
  sm: 'h-9 gap-1.5 rounded-full px-4 text-[13px]',
  md: 'h-10 gap-2 rounded-full px-5 text-[14px]',
  lg: 'h-11 gap-2.5 rounded-full px-6 text-[15px]',
  icon: 'h-9 w-9 rounded-full',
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
      data-magnetic={variant === 'primary' ? 'true' : undefined}
      className={cn(
        'focus-ring inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-all duration-200 disabled:pointer-events-none disabled:opacity-40',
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
      {!loading && trailingIcon && (
        <span className="flex shrink-0 items-center">{trailingIcon}</span>
      )}
    </button>
  )
})

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string }
>(function IconButton({ label, className, children, ...props }, ref) {
  return (
    <button
      ref={ref}
      aria-label={label}
      title={label}
      className={cn(
        'focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-[#57534E] transition hover:bg-[#EFEDE7] hover:text-[#141413]',
        className,
      )}
      {...props}
    >
      {children}
    </button>
  )
})
