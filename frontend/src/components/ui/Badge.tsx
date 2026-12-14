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
        'inline-flex h-[21px] items-center gap-1.5 rounded-[5px] border px-1.5 font-mono text-[9px] font-medium uppercase tracking-[0.08em]',
        meta.text,
        meta.bg,
        meta.border,
        className,
      )}
    >
      {showDot && <span className="h-1 w-1 rounded-full bg-current shadow-[0_0_5px_currentColor]" />}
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
        'inline-flex h-[21px] items-center gap-1.5 rounded-[5px] border px-1.5 text-[9.5px] font-medium',
        meta.text,
        meta.bg,
        meta.border,
        className,
      )}
    >
      <span className={cn('h-1 w-1 rounded-full bg-current', status === 'In Progress' && 'animate-pulse')} />
      {meta.label}
    </span>
  )
}

export function DemoTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex h-[19px] items-center gap-1.5 rounded border border-civic-amber/15 bg-civic-amber/[0.055] px-1.5 font-mono text-[8px] uppercase tracking-[0.14em] text-civic-amber/80',
        className,
      )}
      title="Generated from the deterministic CivicOS demo dataset"
    >
      <span className="h-1 w-1 rounded-full bg-civic-amber/80" />
      Demo data
    </span>
  )
}

export function LiveTag({ label = 'Live simulation' }: { label?: string }) {
  return (
    <span className="inline-flex h-[19px] items-center gap-1.5 rounded border border-civic-green/15 bg-civic-green/[0.055] px-1.5 font-mono text-[8px] uppercase tracking-[0.13em] text-civic-green/85">
      <span className="relative flex h-1.5 w-1.5">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-green/70" />
        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-green" />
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
    cyan: 'border-civic-cyan/18 bg-civic-cyan/[0.065] text-civic-cyan',
    indigo: 'border-civic-indigo/18 bg-civic-indigo/[0.065] text-civic-indigo',
    green: 'border-civic-green/18 bg-civic-green/[0.065] text-civic-green',
    amber: 'border-civic-amber/18 bg-civic-amber/[0.065] text-civic-amber',
    rose: 'border-civic-rose/18 bg-civic-rose/[0.065] text-civic-rose',
    slate: 'border-white/[0.08] bg-white/[0.035] text-slate-400',
  }
  return (
    <span
      className={cn(
        'inline-flex h-[20px] items-center gap-1.5 rounded border px-1.5 font-mono text-[8.5px] uppercase tracking-[0.1em]',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
