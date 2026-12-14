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
  const { issues } = useCivicData()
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
      <div className="border-b border-white/[0.06]">
        <div className="flex items-center gap-3 px-5 py-3">
          <Search className="h-4 w-4 text-slate-500" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search by complaint ID, location, category or status…"
            className="flex-1 bg-transparent text-[12.5px] text-slate-100 outline-none placeholder:text-slate-600"
          />
          <span className="rounded border border-white/10 bg-white/[0.035] px-1.5 py-0.5 font-mono text-[8px] text-slate-600">
            ENTER
          </span>
        </div>
      </div>

      <div className="max-h-[440px] overflow-y-auto p-2">
        {!query.trim() && (
          <>
            <div className="px-3 pb-1.5 pt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-slate-600">
              Quick navigation
            </div>
            {QUICK_LINKS.map((link) => {
              const Icon = link.icon
              return (
                <button
                  key={link.to}
                  onClick={() => go(link.to)}
                  className="group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition hover:bg-white/[0.04]"
                >
                  <span className="grid h-7 w-7 place-items-center rounded border border-white/[0.06] bg-white/[0.02] text-slate-500 group-hover:text-civic-cyan">
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  <span className="flex-1 text-[11.5px] text-slate-300">{link.label}</span>
                  <ArrowRight className="h-3 w-3 text-slate-700 transition group-hover:text-slate-400" />
                </button>
              )
            })}
            <div className="mt-2 border-t border-white/[0.05] px-3 py-2.5 text-[9px] text-slate-600">
              Tip: press <span className="font-mono text-slate-500">Ctrl K</span> anywhere to open this
              interface.
            </div>
          </>
        )}

        {query.trim() && results.length === 0 && (
          <div className="px-4 py-10 text-center text-[11px] text-slate-500">
            No reports matched “{query}”. Press Enter to search the full report register.
          </div>
        )}

        {results.length > 0 && (
          <>
            <div className="flex items-center justify-between px-3 pb-1.5 pt-2 font-mono text-[8px] uppercase tracking-[0.16em] text-slate-600">
              <span>Matched work orders</span>
              <span>{results.length} results</span>
            </div>
            {results.map((issue, index) => (
              <button
                key={issue.id}
                onClick={() => go(`/dashboard/reports/${issue.id}`)}
                className={cn(
                  'group flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left transition hover:bg-white/[0.04]',
                  index === 0 && 'bg-white/[0.025]',
                )}
              >
                <span className="font-mono text-[8.5px] text-civic-cyan/70">{issue.id}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[11.5px] text-slate-300">{issue.title}</span>
                  <span className="mt-0.5 block text-[9px] text-slate-600">
                    {issue.location.area} · {CATEGORY_META[issue.category].label} ·{' '}
                    {relativeTime(issue.reportedAt)}
                  </span>
                </span>
                <SeverityPill severity={issue.severity} showDot={false} />
                <CornerDownLeft className="h-3 w-3 text-slate-700 group-hover:text-slate-500" />
              </button>
            ))}
          </>
        )}
      </div>
    </Modal>
  )
}
