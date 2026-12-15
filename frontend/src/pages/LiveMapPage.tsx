import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Download, RefreshCw, Search, Wrench } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OverviewPresence, ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { LiveTag, SeverityPill } from '@/components/ui/Badge'
import { Panel } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { CityMap } from '@/components/map/CityMap'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, CITY } from '@/data/constants'
import type { Severity } from '@/data/types'
import { buildClusters } from '@/lib/intelligence'
import {
  cn,
  downloadCsv,
  formatNumber,
  priorityScore,
  relativeTime,
} from '@/lib/utils'

type MapDockTab = 'queue' | 'clusters' | 'crews'

export function LiveMapPage() {
  const { issues, teams, isLiveBackend, selectedArea, syncComplaints, notify } =
    useCivicData()
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)
  const [dockTab, setDockTab] = useState<MapDockTab>('queue')
  const [query, setQuery] = useState('')
  const [severityFilter, setSeverityFilter] = useState<Severity | 'all'>('all')
  const [lastSync, setLastSync] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)

  const open = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved'),
    [issues],
  )

  const filteredOpen = useMemo(() => {
    const q = query.trim().toLowerCase()
    return open.filter((issue) => {
      if (severityFilter !== 'all' && issue.severity !== severityFilter) {
        return false
      }
      if (!q) return true
      return (
        issue.title.toLowerCase().includes(q) ||
        issue.id.toLowerCase().includes(q) ||
        issue.location.area.toLowerCase().includes(q) ||
        issue.location.ward.toLowerCase().includes(q)
      )
    })
  }, [open, query, severityFilter])

  const priorityQueue = useMemo(
    () =>
      [...filteredOpen]
        .sort((a, b) => priorityScore(b) - priorityScore(a))
        .slice(0, 12),
    [filteredOpen],
  )
  const clusters = useMemo(
    () => buildClusters(filteredOpen).slice(0, 6),
    [filteredOpen],
  )
  const availableTeams = teams.filter((team) => team.status !== 'Off shift')
  const critical = open.filter((issue) => issue.severity === 'critical')
  const selectedIssue =
    issues.find((issue) => issue.id === selectedIssueId) ?? null

  const refresh = () => {
    setRefreshing(true)
    if (isLiveBackend) {
      void syncComplaints().finally(() => {
        setLastSync(new Date())
        setRefreshing(false)
        notify({
          title: 'Map telemetry synced',
          description: 'Live database coordinates and cluster layers updated.',
          tone: 'success',
        })
      })
      return
    }
    window.setTimeout(() => {
      setLastSync(new Date())
      setRefreshing(false)
      notify({
        title: 'Map telemetry refreshed',
        description: 'Spatial positions and cluster overlays are current.',
        tone: 'success',
      })
    }, 650)
  }

  const exportSignals = () => {
    downloadCsv('urbantiq-map-signals.csv', [
      [
        'Report ID',
        'Title',
        'Category',
        'Severity',
        'Status',
        'Area',
        'Ward',
        'Latitude',
        'Longitude',
        'Priority',
        'Reported at',
      ],
      ...filteredOpen.map((issue) => [
        issue.id,
        issue.title,
        CATEGORY_META[issue.category].label,
        issue.severity,
        issue.status,
        issue.location.area,
        issue.location.ward,
        issue.location.lat,
        issue.location.lng,
        priorityScore(issue),
        issue.reportedAt,
      ]),
    ])
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Spatial Intelligence · Live Map"
        title="City Intelligence"
        description={`Interactive signal topography across ${
          !selectedArea || selectedArea === 'All Areas' ? CITY.name : selectedArea
        } — ${formatNumber(open.length)} active signals, ${formatNumber(critical.length)} critical, ${availableTeams.length}/${teams.length} crews on shift.`}
        meta={
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#78716C]">
            <LiveTag />
            <span className="font-mono">
              Synced {relativeTime(lastSync.toISOString())}
            </span>
          </div>
        }
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={refresh}
              disabled={refreshing}
            >
              <RefreshCw
                className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')}
              />
              {refreshing ? 'Syncing…' : 'Sync'}
            </Button>
            <Button variant="secondary" size="sm" onClick={exportSignals}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      {/* Spacious Map + Editorial Inspector */}
      <ScrollBlurReveal>
        <div className="grid gap-6 xl:grid-cols-12">
          <Panel className="overflow-hidden p-0 xl:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EFEDE7] px-4 py-3">
              <div className="relative min-w-[220px] max-w-sm flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#78716C]" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter area, ward, or ID…"
                  className="h-9 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] pl-8 pr-3 text-xs text-[#141413] placeholder:text-[#78716C] focus:border-[#0D9488] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['all', 'critical', 'high', 'medium'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-xs font-medium capitalize transition-colors',
                      severityFilter === sev
                        ? 'bg-[#141413] text-white'
                        : 'border border-[#E6E4DD] bg-white text-[#57534E] hover:text-[#141413]',
                    )}
                  >
                    {sev === 'all' ? 'All' : sev}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-3">
              <CityMap
                issues={filteredOpen}
                className="h-[620px]"
                selectedId={selectedIssueId}
                onSelect={(issue) => setSelectedIssueId(issue.id)}
              />
            </div>
          </Panel>

          <Panel className="flex flex-col p-5 xl:col-span-4">
            <div className="grid grid-cols-3 gap-1 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] p-1">
              {(
                [
                  { id: 'queue', label: 'Queue' },
                  { id: 'clusters', label: 'Hotspots' },
                  { id: 'crews', label: 'Crews' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDockTab(tab.id)}
                  className={cn(
                    'rounded-full px-2 py-1.5 text-xs font-medium transition-colors',
                    dockTab === tab.id
                      ? 'bg-[#141413] text-white'
                      : 'text-[#57534E] hover:text-[#141413]',
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="mt-4 flex-1 overflow-y-auto pr-1" style={{ maxHeight: 590 }}>
              <OverviewPresence motionKey={dockTab}>
                {dockTab === 'queue' && (
                  <div className="divide-y divide-[#EFEDE7]">
                    {priorityQueue.map((issue) => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => setSelectedIssueId(issue.id)}
                        className={cn(
                          'group flex w-full items-start justify-between gap-3 py-3 text-left transition-colors',
                          selectedIssueId === issue.id
                            ? 'bg-[#0D9488]/[0.06]'
                            : 'hover:bg-[#FAF9F6]',
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <CategoryIcon
                            category={issue.category}
                            size="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#141413] group-hover:text-[#0D9488]">
                              {issue.title}
                            </div>
                            <div className="mt-0.5 text-xs text-[#78716C]">
                              {issue.location.area} ·{' '}
                              {relativeTime(issue.reportedAt)}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <SeverityPill severity={issue.severity} />
                          <span className="font-mono text-[11px] text-[#78716C]">
                            {priorityScore(issue)}
                          </span>
                        </div>
                      </button>
                    ))}
                    {priorityQueue.length === 0 && (
                      <div className="py-10 text-center text-sm text-[#78716C]">
                        No matching open signals.
                      </div>
                    )}
                  </div>
                )}

                {dockTab === 'clusters' && (
                  <div className="divide-y divide-[#EFEDE7]">
                    {clusters.map((cluster) => (
                      <div key={cluster.id} className="space-y-2 py-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[#141413]">
                            {cluster.area}
                          </span>
                          <span className="rounded-full bg-[#0D9488]/10 px-2.5 py-0.5 font-mono text-xs font-medium text-[#0F766E]">
                            {cluster.count} signals
                          </span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#57534E]">
                          {cluster.summary}
                        </p>
                        <div className="flex items-center justify-between text-xs text-[#78716C]">
                          <span>
                            {CATEGORY_META[cluster.category].label}
                          </span>
                          <Link
                            to="/dashboard/intelligence"
                            className="inline-flex items-center gap-1 font-medium text-[#0D9488] hover:text-[#0F766E]"
                          >
                            Deep brief
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {dockTab === 'crews' && (
                  <div className="divide-y divide-[#EFEDE7]">
                    {teams.map((team) => (
                      <div
                        key={team.id}
                        className="flex items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-[#141413]">
                            <Wrench className="h-3.5 w-3.5 text-[#78716C]" />
                            <span className="truncate">{team.name}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-[#78716C]">
                            {team.base} · {team.utilization}% load
                          </div>
                        </div>
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-medium',
                            team.status === 'Available'
                              ? 'bg-[#059669]/10 text-[#047857]'
                              : team.status === 'On assignment'
                                ? 'bg-[#0D9488]/10 text-[#0F766E]'
                                : 'bg-[#EFEDE7] text-[#57534E]',
                          )}
                        >
                          {team.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </OverviewPresence>
            </div>
          </Panel>
        </div>
      </ScrollBlurReveal>

      <IssueDrawer
        issue={selectedIssue}
        onClose={() => setSelectedIssueId(null)}
      />
    </div>
  )
}
