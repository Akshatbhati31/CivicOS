import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Download,
  FilterX,
  Plus,
  Search,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button, IconButton } from '@/components/ui/Button'
import { SeverityPill, StatusPill } from '@/components/ui/Badge'
import { Panel } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { EmptyState, PageSkeleton } from '@/components/ui/States'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { useCivicData } from '@/context/CivicDataContext'
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SEVERITY_META,
  STATUS_META,
  STATUS_ORDER,
} from '@/data/constants'
import type { CivicIssue, IssueCategory, IssueStatus, Severity } from '@/data/types'
import {
  downloadCsv,
  formatCurrency,
  formatDate,
  formatNumber,
  priorityScore,
  relativeTime,
  severityRank,
} from '@/lib/utils'

const PAGE_SIZE = 12
const SEVERITIES: Severity[] = ['critical', 'high', 'medium', 'low']

type SortKey = 'priority' | 'reportedAt' | 'severity' | 'status'

const SORT_OPTIONS: Array<{ value: SortKey; label: string }> = [
  { value: 'priority', label: 'Priority score' },
  { value: 'reportedAt', label: 'Reported date' },
  { value: 'severity', label: 'Severity' },
  { value: 'status', label: 'Workflow status' },
]

function sortValue(issue: CivicIssue, key: SortKey): number {
  if (key === 'priority') return priorityScore(issue)
  if (key === 'reportedAt') return new Date(issue.reportedAt).getTime()
  if (key === 'severity') return severityRank(issue.severity)
  return STATUS_META[issue.status].step
}

function exportRegister(issues: CivicIssue[]) {
  downloadCsv('urbantiq-civic-reports.csv', [
    [
      'Report ID',
      'Title',
      'Category',
      'Severity',
      'Status',
      'Area',
      'Ward',
      'Zone',
      'Address',
      'Reported at',
      'Resolved at',
      'Assigned team',
      'Estimated cost (INR)',
      'Estimated hours',
      'SLA hours',
      'Priority score',
      'Affected people',
      'Source',
    ],
    ...issues.map((issue) => [
      issue.id,
      issue.title,
      CATEGORY_META[issue.category].label,
      issue.severity,
      issue.status,
      issue.location.area,
      issue.location.ward,
      issue.location.zone,
      issue.location.address,
      issue.reportedAt,
      issue.resolvedAt ?? '',
      issue.assignedTeamId ?? '',
      issue.estimate.cost,
      issue.estimate.hours,
      issue.estimate.slaHours,
      priorityScore(issue),
      issue.impact.affectedPeople,
      issue.source,
    ]),
  ])
}

export function ReportsPage() {
  const { issues, teams, isLoading, selectedArea } = useCivicData()
  const [searchParams, setSearchParams] = useSearchParams()

  const [query, setQuery] = useState(searchParams.get('q') ?? '')
  const [category, setCategory] = useState<IssueCategory | 'all'>(
    (searchParams.get('category') as IssueCategory | null) ?? 'all',
  )
  const [severity, setSeverity] = useState<Severity | 'all'>(
    (searchParams.get('severity') as Severity | null) ?? 'all',
  )
  const [status, setStatus] = useState<IssueStatus | 'all'>(
    (searchParams.get('status') as IssueStatus | null) ?? 'all',
  )
  const [sortBy, setSortBy] = useState<SortKey>('priority')
  const [sortDir, setSortDir] = useState<'desc' | 'asc'>('desc')
  const [page, setPage] = useState(1)
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = issues.filter((issue) => {
      if (category !== 'all' && issue.category !== category) return false
      if (severity !== 'all' && issue.severity !== severity) return false
      if (status !== 'all' && issue.status !== status) return false
      if (!q) return true
      return (
        issue.id.toLowerCase().includes(q) ||
        issue.title.toLowerCase().includes(q) ||
        issue.location.area.toLowerCase().includes(q) ||
        issue.location.ward.toLowerCase().includes(q) ||
        issue.location.address.toLowerCase().includes(q)
      )
    })

    return [...list].sort((a, b) => {
      const diff = sortValue(a, sortBy) - sortValue(b, sortBy)
      return sortDir === 'desc' ? -diff : diff
    })
  }, [issues, query, category, severity, status, sortBy, sortDir])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  )

  const selectedIssue = useMemo(
    () => issues.find((issue) => issue.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  )

  const openCount = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved').length,
    [issues],
  )
  const criticalCount = useMemo(
    () =>
      issues.filter(
        (issue) => issue.status !== 'Resolved' && issue.severity === 'critical',
      ).length,
    [issues],
  )
  const inProgressCount = useMemo(
    () => issues.filter((issue) => issue.status === 'In Progress').length,
    [issues],
  )
  const resolvedCount = useMemo(
    () => issues.filter((issue) => issue.status === 'Resolved').length,
    [issues],
  )

  const hasFilters =
    query.trim() !== '' ||
    category !== 'all' ||
    severity !== 'all' ||
    status !== 'all'

  const clearFilters = () => {
    setQuery('')
    setCategory('all')
    setSeverity('all')
    setStatus('all')
    setPage(1)
    setSearchParams({})
  }

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Civic Operations · Reports"
        title="Civic Reports"
        description={`Track, triage, and dispatch infrastructure reports across ${
          !selectedArea || selectedArea === 'All Areas' ? 'all city wards' : selectedArea
        }.`}
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => exportRegister(filtered)}
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
            <Link to="/portal?new=1">
              <Button variant="primary" size="sm">
                <Plus className="h-3.5 w-3.5" />
                Submit report
              </Button>
            </Link>
          </>
        }
      />

      {/* Open Editorial Counter Strip */}
      <ScrollBlurReveal>
        <div className="grid grid-cols-2 divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] py-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-2 first:pl-0">
            <div className="text-xs font-medium text-[#78716C]">Open Queue</div>
            <div className="stat-value mt-1 text-2xl">
              {formatNumber(openCount)}
            </div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">Critical</div>
            <div className="stat-value mt-1 text-2xl text-[#E11D48]">
              {formatNumber(criticalCount)}
            </div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">
              In Progress
            </div>
            <div className="stat-value mt-1 text-2xl text-[#0D9488]">
              {formatNumber(inProgressCount)}
            </div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">Resolved</div>
            <div className="stat-value mt-1 text-2xl text-[#059669]">
              {formatNumber(resolvedCount)}
            </div>
          </div>
        </div>
      </ScrollBlurReveal>

      {/* Filter & Register */}
      <ScrollBlurReveal delay={0.04}>
        <Panel className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center gap-3 border-b border-[#EFEDE7] p-4">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setPage(1)
                }}
                placeholder="Search ID, title, area, ward, or address…"
                className="h-9 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] pl-9 pr-4 text-xs text-[#141413] placeholder:text-[#78716C] focus:border-[#0D9488] focus:outline-none"
              />
            </div>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as IssueCategory | 'all')
                setPage(1)
              }}
              aria-label="Filter by category"
              className="h-9 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
            >
              <option value="all">All categories</option>
              {CATEGORY_ORDER.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].label}
                </option>
              ))}
            </select>

            <select
              value={severity}
              onChange={(e) => {
                setSeverity(e.target.value as Severity | 'all')
                setPage(1)
              }}
              aria-label="Filter by severity"
              className="h-9 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
            >
              <option value="all">All severities</option>
              {SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {SEVERITY_META[sev].label}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as IssueStatus | 'all')
                setPage(1)
              }}
              aria-label="Filter by status"
              className="h-9 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
            >
              <option value="all">All statuses</option>
              {STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                aria-label="Sort reports"
                className="h-9 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    Sort: {opt.label}
                  </option>
                ))}
              </select>
              <IconButton
                label="Toggle sort direction"
                onClick={() =>
                  setSortDir((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                }
              >
                {sortDir === 'desc' ? (
                  <ArrowDown className="h-3.5 w-3.5" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5" />
                )}
              </IconButton>
            </div>

            {hasFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                <FilterX className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>

          {filtered.length === 0 ? (
            <div className="p-8">
              <EmptyState
                title="No matching civic reports"
                description="Try clearing or adjusting your active search and category filters."
                action={
                  hasFilters ? (
                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                      Clear filters
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#EFEDE7] text-[11px] font-medium uppercase tracking-[0.12em] text-[#78716C]">
                      <th className="px-6 py-3.5">Signal</th>
                      <th className="px-4 py-3.5">Location</th>
                      <th className="px-4 py-3.5">Severity</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-4 py-3.5">Assigned Crew</th>
                      <th className="px-4 py-3.5 text-right">Priority</th>
                      <th className="px-6 py-3.5 text-right">Detail</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEDE7]">
                    {pageItems.map((issue) => {
                      const crew = teams.find(
                        (t) => t.id === issue.assignedTeamId,
                      )
                      return (
                        <tr
                          key={issue.id}
                          onClick={() => setSelectedIssueId(issue.id)}
                          className="cursor-pointer transition-colors hover:bg-[#FAF9F6]"
                        >
                          <td className="px-6 py-4">
                            <div className="flex items-start gap-3">
                              <CategoryIcon
                                category={issue.category}
                                size="sm"
                                className="mt-0.5"
                              />
                              <div className="min-w-0">
                                <div className="font-medium text-[#141413]">
                                  {issue.title}
                                </div>
                                <div className="mt-0.5 flex items-center gap-2 text-xs text-[#78716C]">
                                  <span className="font-mono">{issue.id}</span>
                                  <span>·</span>
                                  <span>{relativeTime(issue.reportedAt)}</span>
                                  <span>·</span>
                                  <span>
                                    {formatCurrency(issue.estimate.cost)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <div className="text-[#141413]">
                              {issue.location.area}
                            </div>
                            <div className="text-xs text-[#78716C]">
                              {issue.location.ward}
                            </div>
                          </td>
                          <td className="px-4 py-4">
                            <SeverityPill severity={issue.severity} />
                          </td>
                          <td className="px-4 py-4">
                            <StatusPill status={issue.status} />
                          </td>
                          <td className="px-4 py-4 text-xs text-[#44403C]">
                            {crew ? (
                              crew.name
                            ) : (
                              <span className="text-[#78716C]">Unassigned</span>
                            )}
                          </td>
                          <td className="px-4 py-4 text-right font-mono text-xs font-semibold text-[#141413]">
                            {priorityScore(issue)}
                          </td>
                          <td
                            className="px-6 py-4 text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <Link
                              to={`/dashboard/reports/${issue.id}`}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                            >
                              Open
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-[#EFEDE7] lg:hidden">
                {pageItems.map((issue) => (
                  <div
                    key={issue.id}
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="cursor-pointer space-y-2.5 p-4 transition-colors hover:bg-[#FAF9F6]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <CategoryIcon category={issue.category} size="sm" />
                        <div className="min-w-0">
                          <div className="font-medium text-[#141413]">
                            {issue.title}
                          </div>
                          <div className="mt-0.5 text-xs text-[#78716C]">
                            {issue.id} · {issue.location.area} ·{' '}
                            {formatDate(issue.reportedAt)}
                          </div>
                        </div>
                      </div>
                      <SeverityPill severity={issue.severity} />
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <StatusPill status={issue.status} />
                      <Link
                        to={`/dashboard/reports/${issue.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488]"
                      >
                        Work order
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEDE7] px-6 py-3.5 text-xs text-[#57534E]">
                <span>
                  Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
                  {formatNumber(filtered.length)} reports
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Prev
                  </Button>
                  <span className="font-mono text-[#141413]">
                    {safePage} / {totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </Panel>
      </ScrollBlurReveal>

      <IssueDrawer
        issue={selectedIssue}
        onClose={() => setSelectedIssueId(null)}
      />
    </div>
  )
}
