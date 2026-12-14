import type { ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from './Button'
import { cn } from '@/lib/utils'

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('shimmer-line rounded-md bg-white/[0.04]', className)} />
}

export function PageSkeleton() {
  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-7 w-56" />
        </div>
        <Skeleton className="h-9 w-32" />
      </div>
      <div className="grid grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <Skeleton key={index} className="h-[112px]" />
        ))}
      </div>
      <div className="grid grid-cols-3 gap-4">
        <Skeleton className="col-span-2 h-[460px]" />
        <Skeleton className="h-[460px]" />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Skeleton className="h-64" />
        <Skeleton className="h-64" />
      </div>
    </div>
  )
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode
  title: string
  description: string
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex min-h-52 flex-col items-center justify-center px-6 py-10 text-center', className)}>
      {icon && (
        <div className="mb-3 grid h-10 w-10 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.025] text-slate-500">
          {icon}
        </div>
      )}
      <h3 className="text-[13px] font-medium text-[#141413]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[11px] leading-relaxed text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({
  title = 'Unable to load this view',
  description = 'The data layer did not respond. Retry the request or check the backend connection.',
  onRetry,
}: {
  title?: string
  description?: string
  onRetry?: () => void
}) {
  return (
    <div className="panel flex min-h-72 flex-col items-center justify-center px-6 text-center">
      <div className="mb-4 grid h-11 w-11 place-items-center rounded-lg border border-civic-rose/20 bg-civic-rose/[0.07] text-civic-rose">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-[14px] font-medium text-[#141413]">{title}</h2>
      <p className="mt-1.5 max-w-md text-[11.5px] leading-relaxed text-slate-500">{description}</p>
      {onRetry && (
        <Button className="mt-5" leadingIcon={<RotateCcw className="h-3.5 w-3.5" />} onClick={onRetry}>
          Retry request
        </Button>
      )}
    </div>
  )
}
