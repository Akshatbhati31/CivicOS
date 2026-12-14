import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { DemoTag } from '@/components/ui/Badge'

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  meta,
  className,
}: {
  eyebrow: string
  title: string
  description?: string
  actions?: ReactNode
  meta?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('mb-5 flex flex-wrap items-end justify-between gap-4', className)}>
      <div>
        <div className="eyebrow mb-2 flex items-center gap-2.5">
          <span>{eyebrow}</span>
          <span className="h-2.5 w-px bg-white/10" />
          <DemoTag />
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 className="text-[25px] font-medium leading-tight tracking-[-0.045em] text-slate-50">
            {title}
          </h1>
          {meta}
        </div>
        {description && (
          <p className="mt-1.5 max-w-2xl text-[11.5px] leading-relaxed text-slate-500">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  )
}
