import type { HTMLAttributes, MouseEvent, ReactNode } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Panel({
  className,
  children,
  interactive = false,
  onMouseMove,
  ...props
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    if (interactive) {
      const rect = event.currentTarget.getBoundingClientRect()
      event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
      event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
    }
    onMouseMove?.(event)
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn(interactive ? 'spotlight-card panel-interactive' : 'panel', className)}
      {...props}
    >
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
        {eyebrow && <div className="eyebrow mb-1">{eyebrow}</div>}
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="heading-card truncate">{title}</h2>
          {description && (
            <span className="hidden truncate text-[12.5px] text-[#78716C] xl:block">
              {description}
            </span>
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
        'focus-ring inline-flex items-center gap-1 text-[13px] font-medium text-slate-300 transition hover:text-civic-cyan',
        className,
      )}
    >
      {children}
      <ArrowUpRight className="h-3.5 w-3.5" />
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
