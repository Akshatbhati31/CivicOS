import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  BarChart3,
  BrainCircuit,
  CornerDownLeft,
  FileText,
  Map,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { SeverityPill } from '@/components/ui/Badge'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META } from '@/data/constants'
import { cn, relativeTime } from '@/lib/utils'

const QUICK_LINKS = [
  { to: '/dashboard/map', label: 'Open live city map', icon: Map },
  { to: '/dashboard/intelligence', label: 'Review AI city intelligence', icon: BrainCircuit },
  { to: '/dashboard/optimizer', label: 'Run resource optimization', icon: SlidersHorizontal },
  { to: '/dashboard/analytics', label: 'Open city analytics', icon: BarChart3 },
  { to: '/dashboard/reports', label: 'Browse all civic reports', icon: FileText },
]

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { allIssues: issues } = useCivicData()
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setQuery('')
      const timer = window.setTimeout(() => inputRef.current?.focus(), 80)
      return () => window.clearTimeout(timer)
    }
  }, [open])

  const results = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) return []
    return issues
      .filter((issue) =>
        `${issue.id} ${issue.title} ${issue.location.area} ${CATEGORY_META[issue.category].label} ${issue.status}`
          .toLowerCase()
          .includes(normalized),
      )
      .slice(0, 7)
  }, [issues, query])

  const go = (path: string) => {
    navigate(path)
    onClose()
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      if (results.length) go(`/dashboard/reports/${results[0].id}`)
      else if (query.trim()) go(`/dashboard/reports?q=${encodeURIComponent(query.trim())}`)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Command interface"
      eyebrow="Global search"
      description="Search complaints, jump to intelligence tools, or locate a work order."
      size="lg"
    >
      <div className="border-b border-[#EFEDE7]">
        <div className="flex items-center gap-3 px-5 py-3">
          <Search className="h-4 w-4 text-[#78716C]" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by complaint ID, location, category or status…"
            className="flex-1 bg-transparent text-[14px] text-[#141413] outline-none placeholder:text-[#78716C]"
          />
          <span className="rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-2.5 py-0.5 font-mono text-[11px] text-[#78716C]">
            ENTER
          </span>
        </div>
      </div>

      <div className="max-h-[440px] overflow-y-auto p-2">
        {!query.trim() && (
          <>
            <div className="px-3 pb-2 pt-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#78716C]">
              Quick navigation
            </div>
            {QUICK_LINKS.map((link) => {
              const Icon = link.icon
              return (
                <button
                  key={link.to}
                  onClick={() => go(link.to)}
                  className="group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF9F6]"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#E6E4DD] bg-[#FAF9F6] text-[#57534E] group-hover:text-[#0D9488]">
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className="flex-1 text-[14px] font-medium text-[#141413]">{link.label}</span>
                  <ArrowRight className="h-4 w-4 text-[#A8A29E] transition group-hover:text-[#0D9488]" />
                </button>
              )
            })}
            <div className="mt-2 border-t border-[#EFEDE7] px-3 py-2.5 text-[12px] text-[#78716C]">
              Tip: press <span className="font-mono text-[#141413]">Ctrl K</span> anywhere to open this
              interface.
            </div>
          </>
        )}

        {query.trim() && results.length === 0 && (
          <div className="px-4 py-10 text-center text-[13px] text-[#78716C]">
            No reports matched “{query}”. Press Enter to search the full report register.
          </div>
        )}

        {results.length > 0 && (
          <>
            <div className="flex items-center justify-between px-3 pb-2 pt-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#78716C]">
              <span>Matched work orders</span>
              <span>{results.length} results</span>
            </div>
            {results.map((issue, index) => (
              <button
                key={issue.id}
                onClick={() => go(`/dashboard/reports/${issue.id}`)}
                className={cn(
                  'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-[#FAF9F6]',
                  index === 0 && 'bg-[#FAF9F6]',
                )}
              >
                <span className="font-mono text-[12px] font-semibold text-[#0D9488]">{issue.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-medium text-[#141413]">{issue.title}</span>
                  <span className="mt-0.5 block text-[12px] text-[#78716C]">
                    {issue.location.area} · {CATEGORY_META[issue.category].label} ·{' '}
                    {relativeTime(issue.reportedAt)}
                  </span>
                </span>
                <SeverityPill severity={issue.severity} showDot={false} />
                <CornerDownLeft className="h-3.5 w-3.5 text-[#A8A29E] group-hover:text-[#0D9488]" />
              </button>
            ))}
          </>
        )}
      </div>
    </Modal>
  )
}
