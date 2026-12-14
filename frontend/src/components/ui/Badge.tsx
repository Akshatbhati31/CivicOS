import type { ReactNode } from 'react'
import { STATUS_META, SEVERITY_META } from '@/data/constants'
import type { IssueStatus, Severity } from '@/data/types'
import { cn } from '@/lib/utils'

export function SeverityPill({
  severity,
  showDot = true,
  className,
}: {
  severity: Severity
  showDot?: boolean
  className?: string
}) {
  const meta = SEVERITY_META[severity]
  return (
    <span
      className={cn(
        'inline-flex h-[24px] items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-semibold uppercase tracking-[0.06em]',
        meta.text,
        meta.bg,
        meta.border,
        className,
      )}
    >
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-current shadow-[0_0_6px_currentColor]" />}
      {meta.label}
    </span>
  )
}

export function StatusPill({
  status,
  className,
}: {
  status: IssueStatus
  className?: string
}) {
  const meta = STATUS_META[status]
  return (
    <span
      className={cn(
        'inline-flex h-[24px] items-center gap-1.5 rounded-md border px-2 text-[11.5px] font-medium',
        meta.text,
        meta.bg,
        meta.border,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full bg-current', status === 'In Progress' && 'animate-pulse')} />
      {meta.label}
    </span>
  )
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[24px] items-center gap-1.5 rounded-full border border-[#D97706]/25 bg-[#D97706]/[0.08] px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#B45309]',
        className,
      )}
      title="Generated from the deterministic URBANTIQ demo dataset"
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#D97706]" />
      Demo data
    </span>
  )
}

export function LiveTag({ label = 'Live telemetry' }: { label?: string }) {
  return (
    <span className="inline-flex h-[24px] items-center gap-1.5 rounded-full border border-[#0D9488]/25 bg-[#0D9488]/[0.08] px-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#0F766E]">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#0D9488]/75" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
      </span>
      {label}
    </span>
  )
}

export function SignalBadge({
  children,
  tone = 'cyan',
  className,
}: {
  children: ReactNode
  tone?: 'cyan' | 'indigo' | 'green' | 'amber' | 'rose' | 'slate'
  className?: string
}) {
  const tones = {
    cyan: 'border-civic-cyan/25 bg-civic-cyan/[0.09] text-civic-cyan',
    indigo: 'border-civic-indigo/25 bg-civic-indigo/[0.09] text-civic-indigo',
    green: 'border-civic-green/25 bg-civic-green/[0.09] text-civic-green',
    amber: 'border-civic-amber/25 bg-civic-amber/[0.09] text-civic-amber',
    rose: 'border-civic-rose/25 bg-civic-rose/[0.09] text-civic-rose',
    slate: 'border-white/[0.1] bg-white/[0.04] text-slate-300',
  }
  return (
    <span
      className={cn(
        'inline-flex h-[24px] items-center gap-1.5 rounded-md border px-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
