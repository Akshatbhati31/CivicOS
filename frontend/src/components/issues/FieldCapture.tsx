import { CATEGORY_META, SEVERITY_META } from '@/data/constants'
import type { CivicIssue } from '@/data/types'
import { cn } from '@/lib/utils'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { ScanLine } from 'lucide-react'

export function FieldCapture({
  issue,
  mode = 'thumbnail',
  className,
}: {
  issue: Pick<CivicIssue, 'id' | 'category' | 'severity' | 'image' | 'ai' | 'status'>
  mode?: 'thumbnail' | 'analysis'
  className?: string
}) {
  const meta = CATEGORY_META[issue.category]
  const severity = SEVERITY_META[issue.severity]
  const seed = issue.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0)
  const left = 22 + (seed % 14)
  const top = 30 + (seed % 8)
  const width = 45 + (seed % 9)
  const height = 34 + (seed % 8)

  return (
    <div
      className={cn(
        'relative isolate overflow-hidden bg-ink-900',
        mode === 'thumbnail' ? 'rounded-md' : 'rounded-lg border border-white/[0.08]',
        className,
      )}
    >
      <img
        src={issue.image}
        alt={`Demo field capture for ${meta.label.toLowerCase()} issue ${issue.id}`}
        className="h-full w-full object-cover"
        loading="lazy"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#04070b]/75 via-transparent to-[#04070b]/35" />
      <div className="absolute left-2 top-2 flex items-center gap-1.5">
        <span className="rounded border border-white/[0.12] bg-black/40 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-300 backdrop-blur-md">
          Demo capture
        </span>
        {issue.status === 'Resolved' && (
          <span className="rounded border border-civic-green/25 bg-black/40 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-civic-green backdrop-blur-md">
            Closed
          </span>
        )}
      </div>

      {mode === 'analysis' && (
        <>
          <div
            className="absolute border"
            style={{
              left: `${left}%`,
              top: `${top}%`,
              width: `${width}%`,
              height: `${height}%`,
              borderColor: severity.color,
              boxShadow: `0 0 22px ${severity.color}26`,
            }}
          >
            <span
              className="absolute -top-4 left-0 whitespace-nowrap px-1 font-mono text-[7px] uppercase tracking-[0.09em]"
              style={{ color: severity.color }}
            >
              {meta.shortLabel} anomaly · {issue.ai.confidence}%
            </span>
            <span
              className="absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2"
              style={{ borderColor: severity.color }}
            />
            <span
              className="absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2"
              style={{ borderColor: severity.color }}
            />
            <span
              className="absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b-2 border-l-2"
              style={{ borderColor: severity.color }}
            />
            <span
              className="absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b-2 border-r-2"
              style={{ borderColor: severity.color }}
            />
          </div>
          <div className="absolute inset-x-0 top-0 h-px animate-scan-y bg-gradient-to-r from-transparent via-civic-cyan/60 to-transparent" />
          <div className="absolute bottom-2 right-2 flex items-center gap-1.5 rounded border border-white/[0.1] bg-black/45 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-300 backdrop-blur-md">
            <ScanLine className="h-2.5 w-2.5 text-civic-cyan" />
            Vision pass
          </div>
        </>
      )}

      <div className="absolute bottom-2 left-2 flex items-center gap-1.5">
        <span
          className="grid h-5 w-5 place-items-center rounded border backdrop-blur-md"
          style={{ borderColor: `${meta.color}2E`, backgroundColor: 'rgba(4,7,11,0.5)' }}
        >
          <CategoryIcon category={issue.category} size="xs" className="border-0 bg-transparent" />
        </span>
        <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-400">
          {issue.id}
        </span>
      </div>
    </div>
  )
}
