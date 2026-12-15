import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Download,
  Map as MapIcon,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { DemoTag, LiveTag, SeverityPill } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { MeterBar, ScoreRing } from '@/components/ui/ScoreRing'
import { PageSkeleton } from '@/components/ui/States'
import { CityMap } from '@/components/map/CityMap'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { ReportsTrendChart } from '@/components/charts/TrendChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META } from '@/data/constants'
import { buildCityTrend, windowDelta } from '@/lib/analytics'
import {
  averageResolution,
  buildClusters,
  categoryCounts,
  cityRiskIndex,
  resolutionSlaRate,
} from '@/lib/intelligence'
import {
  formatDate,
  formatNumber,
  priorityScore,
  relativeTime,
} from '@/lib/utils'

export function DashboardOverview() {
  const { city, issues, teams, isLoading, isLiveBackend, selectedArea } =
    useCivicData()
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)

  const open = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved'),
    [issues],
  )
  const resolved = useMemo(
    () => issues.filter((issue) => issue.status === 'Resolved'),
    [issues],
  )
  const criticalOpen = useMemo(
    () => open.filter((issue) => issue.severity === 'critical'),
    [open],
  )
  const readyTeams = useMemo(
    () => teams.filter((team) => team.status === 'Available'),
    [teams],
  )
  const prioritized = useMemo(
    () =>
      [...open]
        .sort((a, b) => priorityScore(b) - priorityScore(a))
        .slice(0, 5),
    [open],
  )
  const clusters = useMemo(() => buildClusters(open), [open])
  const trend14 = useMemo(() => buildCityTrend(issues, 14), [issues])
  const delta7 = useMemo(
    () => windowDelta(trend14.map((point) => point.reported)),
    [trend14],
  )
  const categories = useMemo(() => categoryCounts(issues), [issues])
  const risk = useMemo(() => cityRiskIndex(issues, trend14), [issues, trend14])
  const sla = useMemo(() => resolutionSlaRate(issues), [issues])
  const avgRes = useMemo(() => averageResolution(issues), [issues])

  const selectedIssue = useMemo(
    () => issues.find((issue) => issue.id === selectedIssueId) ?? null,
    [issues, selectedIssueId],
  )

  const exportBrief = () => {
    const lines = [
      'URBANTIQ — Urban Operations Brief',
      `Jurisdiction: ${!selectedArea || selectedArea === 'All Areas' ? `${city.name} Metropolitan` : selectedArea}`,
      `Generated: ${formatDate(new Date().toISOString())}`,
      '',
      `City Risk Index: ${risk}/100`,
      `SLA Compliance: ${sla}%`,
      `Mean Resolution: ${avgRes.toFixed(1)}h`,
      `Open Signals: ${open.length} (${criticalOpen.length} critical)`,
      `Resolved Signals: ${resolved.length}`,
      `Ready Field Crews: ${readyTeams.length}/${teams.length}`,
      '',
      'Top Priority Interventions:',
      ...prioritized.map(
        (issue, idx) =>
          `${idx + 1}. [${issue.id}] ${issue.title} — ${issue.location.area} (${issue.severity.toUpperCase()}, priority ${priorityScore(issue)})`,
      ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'urbantiq-city-brief.txt'
    link.click()
    URL.revokeObjectURL(url)
  }

  if (isLoading) {
    return <PageSkeleton />
  }

  const topCluster = clusters[0]
  const riskTone =
    risk >= 65 ? '#E11D48' : risk >= 40 ? '#D97706' : '#0D9488'
  const riskLabel =
    risk >= 65 ? 'Elevated load' : risk >= 40 ? 'Moderate load' : 'Nominal'
  const headingTitle =
    !selectedArea || selectedArea === 'All Areas'
      ? 'Citywide Intelligence'
      : `${selectedArea} Intelligence`
  const closurePct = issues.length
    ? Math.round((resolved.length / issues.length) * 100)
    : 0

  return (
    <div className="space-y-10">
      <PageHeader
        eyebrow="Urban Intelligence · Overview"
        title={headingTitle}
        description="A calm, high-signal view of urban infrastructure health, priority field interventions, and resolution momentum."
        meta={
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#78716C]">
            {isLiveBackend ? <LiveTag /> : <DemoTag />}
            <span className="font-mono">
              {formatNumber(issues.length)} tracked signals
            </span>
          </div>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportBrief}>
              <Download className="h-3.5 w-3.5" />
              Export brief
            </Button>
            <Link to="/dashboard/map">
              <Button variant="primary" size="sm">
                <MapIcon className="h-3.5 w-3.5" />
                Explore map
              </Button>
            </Link>
          </>
        }
      />

      {/* Editorial Condition Band — Open Typography + Hairline Dividers */}
      <ScrollBlurReveal>
        <section className="grid gap-8 border-y border-[#E6E4DD] py-8 lg:grid-cols-12 lg:items-center">
          <div className="flex items-center gap-6 lg:col-span-5">
            <ScoreRing value={risk} color={riskTone} size={102} label="RISK" />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="text-[11px] font-mono uppercase tracking-[0.14em] text-[#78716C]">
                Operating Condition
              </div>
              <div className="font-display text-2xl font-semibold tracking-tight text-[#141413]">
                {riskLabel}
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-[#57534E]">
                  <span>SLA compliance</span>
                  <span className="font-mono font-semibold text-[#0D9488]">
                    {sla}%
                  </span>
                </div>
                <MeterBar value={sla} color="#0D9488" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-[#E6E4DD] lg:col-span-7">
            <Link
              to="/dashboard/reports"
              className="group px-4 py-1 first:pl-0 transition-opacity hover:opacity-80 sm:px-6"
            >
              <div className="text-xs font-medium text-[#78716C]">
                Active Issues
              </div>
              <div className="stat-value mt-2">{formatNumber(open.length)}</div>
              <div className="mt-1.5 inline-flex items-center gap-1 text-xs text-[#57534E]">
                {delta7 > 0 ? (
                  <TrendingUp className="h-3.5 w-3.5 text-[#D97706]" />
                ) : (
                  <TrendingDown className="h-3.5 w-3.5 text-[#0D9488]" />
                )}
                <span>
                  {delta7 >= 0 ? `+${delta7}%` : `${delta7}%`} vs 7d
                </span>
              </div>
            </Link>

            <Link
              to="/dashboard/reports?severity=critical"
              className="group px-4 py-1 transition-opacity hover:opacity-80 sm:px-6"
            >
              <div className="text-xs font-medium text-[#78716C]">
                Critical Priority
              </div>
              <div className="stat-value mt-2 text-[#E11D48]">
                {formatNumber(criticalOpen.length)}
              </div>
              <div className="mt-1.5 text-xs text-[#57534E]">
                {readyTeams.length} crews available
              </div>
            </Link>

            <Link
              to="/dashboard/analytics"
              className="group px-4 py-1 transition-opacity hover:opacity-80 sm:px-6"
            >
              <div className="text-xs font-medium text-[#78716C]">
                Resolution Progress
              </div>
              <div className="stat-value mt-2 text-[#0D9488]">
                {closurePct}%
              </div>
              <div className="mt-1.5 text-xs text-[#57534E]">
                {avgRes.toFixed(1)}h mean turnaround
              </div>
            </Link>
          </div>
        </section>
      </ScrollBlurReveal>

      {/* Asymmetric Feature Grid: Spatial Canvas + Priority Feed & AI Insight */}
      <ScrollBlurReveal delay={0.04}>
        <div className="grid gap-8 lg:grid-cols-12">
          <Panel className="overflow-hidden p-0 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-[#EFEDE7] px-6 py-4">
              <div>
                <h2 className="heading-card">Live Spatial Canvas</h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  {open.length} open markers · {clusters.length} active hotspots
                </p>
              </div>
              <Link
                to="/dashboard/map"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
              >
                City Intelligence
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="p-3">
              <CityMap
                issues={open}
                className="h-[410px]"
                selectedId={selectedIssueId}
                onSelect={(issue) => setSelectedIssueId(issue.id)}
              />
            </div>
          </Panel>

          <div className="flex flex-col justify-between gap-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between pb-3">
                <div>
                  <h2 className="heading-section">Priority Activity</h2>
                  <p className="text-xs text-[#78716C]">
                    Ranked by urgency and population impact
                  </p>
                </div>
                <Link
                  to="/dashboard/reports"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  All reports
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="divide-y divide-[#E6E4DD] border-t border-[#E6E4DD]">
                {prioritized.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => setSelectedIssueId(issue.id)}
                    className="group flex w-full items-start justify-between gap-3 py-3.5 text-left transition-colors hover:bg-white/70"
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <CategoryIcon
                        category={issue.category}
                        size="sm"
                        className="mt-0.5"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-[#141413] group-hover:text-[#0D9488]">
                          {issue.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[#78716C]">
                          <span className="font-mono">{issue.id}</span>
                          <span>·</span>
                          <span className="truncate">{issue.location.area}</span>
                          <span>·</span>
                          <span>{relativeTime(issue.reportedAt)}</span>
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
                {prioritized.length === 0 && (
                  <div className="py-10 text-center text-sm text-[#78716C]">
                    No open issues in this sector.
                  </div>
                )}
              </div>
            </div>

            {topCluster && (
              <div className="rounded-2xl border border-[#0D9488]/20 bg-[#0D9488]/[0.06] p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
                    <Sparkles className="h-3.5 w-3.5" />
                    AI Pattern Brief
                  </span>
                  <span className="font-mono text-xs text-[#57534E]">
                    {topCluster.count} correlated
                  </span>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-[#292524]">
                  {topCluster.summary}
                </p>
                <div className="mt-3 flex items-center justify-between border-t border-[#0D9488]/15 pt-3 text-xs">
                  <span className="text-[#57534E]">
                    Sector:{' '}
                    <strong className="text-[#141413]">{topCluster.area}</strong>
                  </span>
                  <Link
                    to="/dashboard/intelligence"
                    className="inline-flex items-center gap-1 font-medium text-[#0D9488] hover:text-[#0F766E]"
                  >
                    Open AI Insights
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </ScrollBlurReveal>

      {/* Bottom Open Telemetry */}
      <ScrollBlurReveal delay={0.08}>
        <div className="grid gap-8 border-t border-[#E6E4DD] pt-8 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <PanelHeader
              title="Signal Velocity"
              description="14-day incoming vs resolved civic reports"
              action={
                <Link
                  to="/dashboard/analytics"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#0D9488] hover:text-[#0F766E]"
                >
                  Analytics
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <Panel className="mt-4 p-5">
              <ReportsTrendChart data={trend14} height={240} />
            </Panel>
          </div>

          <div className="lg:col-span-4">
            <PanelHeader
              title="Category Mix"
              description="Share of civic signals"
            />
            <Panel className="mt-4 flex flex-col items-center p-5">
              <CategoryDonut data={categories} />
              <div className="mt-4 grid w-full grid-cols-2 gap-x-4 gap-y-2 border-t border-[#EFEDE7] pt-3">
                {[...categories]
                  .sort((a, b) => b.value - a.value)
                  .slice(0, 4)
                  .map((item) => {
                    const meta =
                      CATEGORY_META[item.category as keyof typeof CATEGORY_META]
                    return (
                      <div
                        key={item.category}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate text-[#57534E]">
                          {meta?.label ?? item.label}
                        </span>
                        <span className="font-mono font-semibold text-[#141413]">
                          {item.value}
                        </span>
                      </div>
                    )
                  })}
              </div>
            </Panel>
          </div>
        </div>
      </ScrollBlurReveal>

      <IssueDrawer
        issue={selectedIssue}
        onClose={() => setSelectedIssueId(null)}
      />
    </div>
  )
}
