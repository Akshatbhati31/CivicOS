import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'
import { DemoTag, LiveTag } from '@/components/ui/Badge'
import { useCivicData } from '@/context/CivicDataContext'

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
  const { isLiveBackend } = useCivicData()
  const reducedMotion = useReducedMotion()

  const content = (
    <>
      <div>
        <div className="eyebrow mb-2 flex items-center gap-2.5">
          <span className="text-[#0D9488]">{eyebrow}</span>
          <span className="h-3 w-px bg-[#D4D1C7]" />
          {meta ?? (isLiveBackend ? <LiveTag label="PostgreSQL live" /> : <DemoTag />)}
        </div>
        <h1 className="heading-page">{title}</h1>
        {description && (
          <p className="mt-2.5 max-w-2xl text-[15px] leading-relaxed text-[#57534E]">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </>
  )

  if (reducedMotion) {
    return (
      <div className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}>
        {content}
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
      className={cn('mb-6 flex flex-wrap items-end justify-between gap-4', className)}
    >
      {content}
    </motion.div>
  )
}
