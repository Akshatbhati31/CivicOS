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
  MapPin,
  Plus,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button, IconButton } from '@/components/ui/Button'
import { SeverityPill, StatusPill } from '@/components/ui/Badge'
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
  cn,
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

function ageHours(issue: CivicIssue): number {
  return (Date.now() - new Date(issue.reportedAt).getTime()) / 3_600_000
}

function exportRegister(issues: CivicIssue[]) {
  downloadCsv('civicos-civic-reports.csv', [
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
      issue.assignedTeamId ?? 'Unassigned',
      issue.estimate.cost,
      issue.estimate.hours,
      issue.estimate.slaHours,
      priorityScore(issue),
      issue.impact.affectedPeople,
      issue.source === 'citizen' ? 'Citizen submission' : 'Seed demo data',
    ]),
  ])
}

export function ReportsPage() {
  const { issues, teams, isLoading } = useCivicData()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)

  const rawSearch = searchParams.get('q') ?? ''
  const rawCategory = searchParams.get('category') ?? 'all'
  const rawSeverity = searchParams.get('severity') ?? 'all'
  const rawStatus = searchParams.get('status') ?? 'all'
  const rawSort = searchParams.get('sort') ?? 'priority'
  const sortDirection = searchParams.get('dir') === 'asc' ? 'asc' : 'desc'
  const page = Math.max(1, Number(searchParams.get('page') ?? 1) || 1)

  const category: IssueCategory | 'all' = (CATEGORY_ORDER as readonly string[]).includes(rawCategory)
    ? (rawCategory as IssueCategory)
    : 'all'
  const severity: Severity | 'all' = (SEVERITIES as readonly string[]).includes(rawSeverity)
    ? (rawSeverity as Severity)
    : 'all'
  const status: IssueStatus | 'all' = (STATUS_ORDER as readonly string[]).includes(rawStatus)
    ? (rawStatus as IssueStatus)
    : 'all'
  const sortBy: SortKey = SORT_OPTIONS.some((option) => option.value === rawSort)
    ? (rawSort as SortKey)
    : 'priority'

  const updateParam = (key: string, value: string, defaultValue?: string) => {
    const next = new URLSearchParams(searchParams)
    if (!value || value === defaultValue) next.delete(key)
    else next.set(key, value)
    if (key !== 'page') next.delete('page')
    setSearchParams(next, { replace: true })
  }

  const activeFilterCount = [
    rawCategory !== 'all',
    rawSeverity !== 'all',
    rawStatus !== 'all',
    rawSearch.length > 0,
  ].filter(Boolean).length

  const stats = useMemo(() => {
    const open = issues.filter((issue) => issue.status !== 'Resolved')
    const resolvedWeek = issues.filter(
      (issue) =>
        issue.resolvedAt && Date.now() - new Date(issue.resolvedAt).getTime() < 7 * 86_400_000,
    ).length
    return {
      open: open.length,
      critical: open.filter((issue) => issue.severity === 'critical').length,
      unassigned: open.filter((issue) => !issue.assignedTeamId).length,
      resolvedWeek,
    }
  }, [issues])

  const filtered = useMemo(() => {
    const query = rawSearch.trim().toLowerCase()
    return issues
      .filter((issue) => {
        if (category !== 'all' && issue.category !== category) return false
        if (severity !== 'all' && issue.severity !== severity) return false
        if (status !== 'all' && issue.status !== status) return false
        if (!query) return true
        return `${issue.id} ${issue.title} ${issue.description} ${issue.location.address} ${issue.location.area} ${issue.location.ward} ${issue.reporter.name} ${CATEGORY_META[issue.category].label} ${issue.status}`
          .toLowerCase()
          .includes(query)
      })
      .sort((a, b) => {
        const delta = sortValue(b, sortBy) - sortValue(a, sortBy)
        return sortDirection === 'desc' ? delta : -delta
      })
  }, [issues, category, severity, status, rawSearch, sortBy, sortDirection])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)
  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId) ?? null

  const pageNumbers = useMemo(() => {
    if (pageCount <= 6) return Array.from({ length: pageCount }, (_, index) => index + 1)
    const start = Math.max(1, Math.min(safePage - 2, pageCount - 4))
    return Array.from({ length: 5 }, (_, index) => start + index)
  }, [pageCount, safePage])

  const clearFilters = () => {
    setSearchParams(new URLSearchParams(), { replace: true })
  }

  if (isLoading) return <PageSkeleton />

  const toggleDirection = () => updateParam('dir', sortDirection === 'desc' ? 'asc' : 'desc', 'desc')

  return (
    <div>
      <PageHeader
        eyebrow="Operations / Report register"
        title="Civic Reports"
        description="Every citizen signal, sensor alert and field observation in one auditable work-order register."
        meta={
          <span className="rounded border border-white/[0.08] bg-white/[0.025] px-2 py-0.5 font-mono text-[9px] text-slate-500">
            {formatNumber(issues.length)} RECORDS
          </span>
        }
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => exportRegister(filtered)}
            >
              Export {activeFilterCount ? 'filtered' : 'register'}
            </Button>
            <Link to="/portal">
              <Button variant="primary" leadingIcon={<Plus className="h-3.5 w-3.5" />}>
                Log report
              </Button>
            </Link>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {[
          {
            label: 'Open work orders',
            value: formatNumber(stats.open),
            note: 'Active in the current register',
            color: '#FBBF24',
          },
          {
            label: 'Critical open',
            value: formatNumber(stats.critical),
            note: 'Require immediate operator review',
            color: '#FB7185',
          },
          {
            label: 'Unassigned',
            value: formatNumber(stats.unassigned),
            note: 'Awaiting crew dispatch',
            color: '#818CF8',
          },
          {
            label: 'Resolved · 7 days',
            value: formatNumber(stats.resolvedWeek),
            note: 'Verified close-outs',
            color: '#34D399',
          },
        ].map((item) => (
          <div key={item.label} className="panel flex items-center justify-between gap-3 px-3.5 py-3">
            <div>
              <div className="text-[8.5px] font-medium uppercase tracking-[0.115em] text-slate-500">
                {item.label}
              </div>
              <div className="num mt-1.5 text-[22px] font-medium leading-none text-slate-100">
                {item.value}
              </div>
              <div className="mt-1 text-[8.5px] text-slate-600">{item.note}</div>
            </div>
            <span
              className="h-8 w-[2px] shrink-0 rounded-full"
              style={{ backgroundColor: item.color, opacity: 0.6 }}
            />
          </div>
        ))}
      </div>

      <div className="panel mb-3 p-3">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center">
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
            <input
              value={rawSearch}
              onChange={(event) => updateParam('q', event.target.value)}
              placeholder="Search ID, title, street, area or reporter…"
              className="civic-input h-9 py-0 pl-9 text-[11.5px]"
              aria-label="Search reports"
            />
            {rawSearch && (
              <button
                onClick={() => updateParam('q', '')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] text-slate-600 transition hover:text-slate-300"
              >
                Clear
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:w-auto">
            <select
              value={category}
              onChange={(event) => updateParam('category', event.target.value, 'all')}
              className="civic-select h-9 w-full py-0 text-[10.5px] xl:w-[138px]"
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {CATEGORY_ORDER.map((value) => (
                <option key={value} value={value}>
                  {CATEGORY_META[value].label}
                </option>
              ))}
            </select>
            <select
              value={severity}
              onChange={(event) => updateParam('severity', event.target.value, 'all')}
              className="civic-select h-9 w-full py-0 text-[10.5px] xl:w-[112px]"
              aria-label="Filter by severity"
            >
              <option value="all">All severities</option>
              {SEVERITIES.map((value) => (
                <option key={value} value={value}>
                  {SEVERITY_META[value].label}
                </option>
              ))}
            </select>
            <select
              value={status}
              onChange={(event) => updateParam('status', event.target.value, 'all')}
              className="civic-select h-9 w-full py-0 text-[10.5px] xl:w-[128px]"
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {STATUS_ORDER.map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
            <div className="flex gap-1.5">
              <select
                value={sortBy}
                onChange={(event) => updateParam('sort', event.target.value, 'priority')}
                className="civic-select h-9 min-w-0 flex-1 py-0 text-[10.5px] xl:w-[142px]"
                aria-label="Sort reports"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <IconButton
                label={`Sort ${sortDirection === 'desc' ? 'descending' : 'ascending'}`}
                onClick={toggleDirection}
                className="h-9 w-9 shrink-0 rounded-lg border border-white/[0.08] bg-ink-950/60"
              >
                {sortDirection === 'desc' ? (
                  <ArrowDown className="h-3.5 w-3.5" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5" />
                )}
              </IconButton>
            </div>
          </div>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] pt-2.5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-3 w-3 text-slate-600" />
            <span className="text-[9.5px] text-slate-500">
              Showing <span className="text-slate-300">{pageItems.length}</span> of{' '}
              <span className="text-slate-300">{filtered.length}</span> matching work orders
            </span>
            {activeFilterCount > 0 && (
              <span className="rounded border border-civic-cyan/15 bg-civic-cyan/[0.05] px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.08em] text-civic-cyan/75">
                {activeFilterCount} filter{activeFilterCount > 1 ? 's' : ''} active
              </span>
            )}
          </div>
          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="flex items-center gap-1.5 text-[9.5px] text-slate-500 transition hover:text-slate-200"
            >
              <FilterX className="h-3 w-3" /> Clear all filters
            </button>
          )}
        </div>
      </div>

      <div className="panel overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search className="h-4 w-4" />}
            title="No reports match this filter set"
            description="Try a broader search, remove a severity or status constraint, or restore the seed dataset from Settings."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Reset filters
              </Button>
            }
          />
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full min-w-[980px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] bg-white/[0.014]">
                    {[
                      'Work order',
                      'Category',
                      'Severity',
                      'Status',
                      'Assigned crew',
                      'Reported',
                      'Priority',
                      '',
                    ].map((label) => (
                      <th
                        key={label}
                        className={cn(
                          'px-3.5 py-2.5 font-mono text-[7.5px] font-medium uppercase tracking-[0.14em] text-slate-600',
                          label === 'Priority' && 'text-right',
                        )}
                      >
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.045]">
                  {pageItems.map((issue) => {
                    const team = teams.find((entry) => entry.id === issue.assignedTeamId)
                    const score = priorityScore(issue)
                    const overdue =
                      issue.status !== 'Resolved' && ageHours(issue) > issue.estimate.slaHours
                    return (
                      <tr
                        key={issue.id}
                        onClick={() => setSelectedIssueId(issue.id)}
                        className="group cursor-pointer transition hover:bg-white/[0.025]"
                      >
                        <td className="max-w-[320px] px-3.5 py-2.5">
                          <div className="flex items-start gap-2.5">
                            <CategoryIcon category={issue.category} size="sm" className="mt-0.5" />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[8px] uppercase tracking-[0.09em] text-civic-cyan/70">
                                  {issue.id}
                                </span>
                                {issue.source === 'citizen' && (
                                  <span className="rounded border border-civic-green/15 bg-civic-green/[0.05] px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.08em] text-civic-green/80">
                                    Citizen
                                  </span>
                                )}
                                {overdue && (
                                  <span className="rounded border border-civic-rose/15 bg-civic-rose/[0.05] px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.08em] text-civic-rose/80">
                                    SLA breach
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 truncate text-[11px] font-medium text-slate-300 group-hover:text-slate-100">
                                {issue.title}
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 text-[8.5px] text-slate-600">
                                <MapPin className="h-2.5 w-2.5" />
                                {issue.location.area}
                                <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                                <span className="truncate">{issue.location.address.split(',')[0]}</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5 text-[9.5px] text-slate-500">
                          {CATEGORY_META[issue.category].label}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <SeverityPill severity={issue.severity} />
                        </td>
                        <td className="px-3.5 py-2.5">
                          <StatusPill status={issue.status} />
                        </td>
                        <td className="max-w-[150px] px-3.5 py-2.5">
                          <div className="truncate text-[9.5px] text-slate-400">
                            {team?.name ?? 'Unassigned'}
                          </div>
                          <div className="mt-0.5 truncate font-mono text-[7.5px] text-slate-600">
                            {team ? `${team.crewType} · ${team.lead}` : 'Awaiting dispatch'}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-3.5 py-2.5">
                          <div className="text-[9.5px] text-slate-400">{formatDate(issue.reportedAt)}</div>
                          <div className="mt-0.5 font-mono text-[7.5px] text-slate-600">
                            {relativeTime(issue.reportedAt)}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <div className="h-1 w-12 overflow-hidden rounded-full bg-white/[0.06]">
                              <div
                                className="h-full rounded-full"
                                style={{
                                  width: `${score}%`,
                                  backgroundColor:
                                    score >= 75 ? '#FB7185' : score >= 55 ? '#FBBF24' : '#38BDF8',
                                }}
                              />
                            </div>
                            <span className="num w-5 text-[10px] text-slate-300">{score}</span>
                          </div>
                          <div className="mt-1 font-mono text-[7px] text-slate-700">
                            {formatCurrency(issue.estimate.cost)} · {issue.estimate.hours}h
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <Link
                            to={`/dashboard/reports/${issue.id}`}
                            onClick={(event) => event.stopPropagation()}
                            className="focus-ring inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-600 transition hover:bg-white/[0.05] hover:text-civic-cyan"
                            aria-label={`Open full record for ${issue.id}`}
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-white/[0.05] lg:hidden">
              {pageItems.map((issue) => {
                const team = teams.find((entry) => entry.id === issue.assignedTeamId)
                return (
                  <div key={issue.id} className="p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => setSelectedIssueId(issue.id)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[8px] uppercase tracking-[0.09em] text-civic-cyan/70">
                            {issue.id}
                          </span>
                          <SeverityPill severity={issue.severity} />
                        </div>
                        <div className="mt-1.5 text-[12px] font-medium leading-snug text-slate-200">
                          {issue.title}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[8.5px] text-slate-600">
                          <MapPin className="h-2.5 w-2.5" />
                          {issue.location.area} · {CATEGORY_META[issue.category].label} ·{' '}
                          {relativeTime(issue.reportedAt)}
                        </div>
                      </button>
                      <Link
                        to={`/dashboard/reports/${issue.id}`}
                        className="focus-ring grid h-7 w-7 shrink-0 place-items-center rounded-md text-slate-600 hover:text-civic-cyan"
                        aria-label={`Open ${issue.id}`}
                      >
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/[0.045] pt-2.5">
                      <div className="flex items-center gap-1.5">
                        <StatusPill status={issue.status} />
                        <span className="rounded border border-white/[0.06] px-1.5 py-0.5 font-mono text-[7px] uppercase text-slate-600">
                          {team?.name ?? 'Unassigned'}
                        </span>
                      </div>
                      <span className="num text-[10px] text-slate-400">
                        P{priorityScore(issue)}
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] bg-white/[0.012] px-3.5 py-2.5">
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-slate-600">
                Page {safePage} of {pageCount} · {filtered.length} work orders
              </span>
              <div className="flex items-center gap-1">
                <IconButton
                  label="Previous page"
                  disabled={safePage <= 1}
                  onClick={() => updateParam('page', String(safePage - 1), '1')}
                  className="h-7 w-7 disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </IconButton>
                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    onClick={() => updateParam('page', String(number), '1')}
                    className={cn(
                      'focus-ring h-7 min-w-[28px] rounded-md px-1.5 font-mono text-[9px] transition',
                      number === safePage
                        ? 'border border-civic-cyan/25 bg-civic-cyan/[0.1] text-civic-cyan'
                        : 'text-slate-600 hover:bg-white/[0.04] hover:text-slate-300',
                    )}
                  >
                    {number}
                  </button>
                ))}
                <IconButton
                  label="Next page"
                  disabled={safePage >= pageCount}
                  onClick={() => updateParam('page', String(safePage + 1), '1')}
                  className="h-7 w-7 disabled:pointer-events-none disabled:opacity-30"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            </div>
          </>
        )}
      </div>

      <IssueDrawer issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
    </div>
  )
}
