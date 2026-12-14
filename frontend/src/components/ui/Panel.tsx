import type { HTMLAttributes, ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Panel({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('panel', className)} {...props}>
      {children}
    </div>
  )
}

export function PanelHeader({
  title,
  eyebrow,
  description,
  action,
  className,
}: {
  title: string
  eyebrow?: string
  description?: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('panel-header relative z-10', className)}>
      <div className="min-w-0">
        {eyebrow && <div className="eyebrow mb-1.5">{eyebrow}</div>}
        <div className="flex items-baseline gap-2.5">
          <h2 className="truncate text-[12.5px] font-medium tracking-[-0.01em] text-slate-200">
            {title}
          </h2>
          {description && (
            <span className="hidden truncate text-[10px] text-slate-500 xl:block">{description}</span>
          )}
        </div>
      </div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  )
}

export function TextLink({
  children,
  onClick,
  className,
}: {
  children: ReactNode
  onClick?: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'focus-ring inline-flex items-center gap-1 text-[10px] font-medium text-slate-400 transition hover:text-civic-cyan',
        className,
      )}
    >
      {children}
      <ArrowUpRight className="h-3 w-3" />
    </button>
  )
}

export function SectionLabel({
  children,
  action,
  className,
}: {
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-3 flex items-center justify-between gap-4', className)}>
      <span className="eyebrow flex items-center gap-2">
        <span className="h-px w-3 bg-civic-cyan/50" />
        {children}
      </span>
      {action}
    </div>
  )
}
