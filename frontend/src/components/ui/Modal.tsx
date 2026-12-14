import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { IconButton } from './Button'
import { cn } from '@/lib/utils'

export function Modal({
  open,
  onClose,
  title,
  eyebrow,
  description,
  children,
  footer,
  size = 'md',
  className,
}: {
  open: boolean
  onClose: () => void
  title: string
  eyebrow?: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
  className?: string
}) {
  useEffect(() => {
    if (!open) return
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', handleKey)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', handleKey)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onClose])

  const widths = {
    sm: 'max-w-sm',
    md: 'max-w-lg',
    lg: 'max-w-2xl',
    xl: 'max-w-4xl',
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center px-4 py-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
        >
          <div
            className="absolute inset-0 bg-[#141413]/30 backdrop-blur-[3px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className={cn(
              'panel relative z-10 max-h-[88vh] w-full overflow-hidden rounded-2xl border-[#E6E4DD] bg-white shadow-panel-lg',
              widths[size],
              className,
            )}
            initial={{ opacity: 0, y: 10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.99 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#EFEDE7] px-6 py-4">
              <div>
                {eyebrow && <div className="eyebrow mb-1.5 text-[#0D9488]">{eyebrow}</div>}
                <h2 className="font-display text-[20px] font-semibold tracking-[-0.02em] text-[#141413]">
                  {title}
                </h2>
                {description && (
                  <p className="mt-1 max-w-md text-[13px] leading-relaxed text-[#57534E]">
                    {description}
                  </p>
                )}
              </div>
              <IconButton label="Close dialog" onClick={onClose} className="-mr-1 -mt-1">
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="max-h-[calc(88vh-128px)] overflow-y-auto">{children}</div>
            {footer && (
              <div className="flex items-center justify-end gap-2 border-t border-white/[0.065] bg-white/[0.012] px-5 py-3">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
