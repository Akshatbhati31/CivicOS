import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Download,
  ExternalLink,
  FileText,
  Map as MapIcon,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { DemoTag, LiveTag } from '@/components/ui/Badge'
import { Panel, PanelHeader, TextLink } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Sparkline } from '@/components/ui/Sparkline'
import { MeterBar, ScoreRing } from '@/components/ui/ScoreRing'
import { PageSkeleton } from '@/components/ui/States'
import { CityMap } from '@/components/map/CityMap'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { ReportsTrendChart } from '@/components/charts/TrendChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, SEVERITY_META } from '@/data/constants'
import { buildCityTrend, trendWindows, windowDelta } from '@/lib/analytics'
import {
  averageResolution,
  buildClusters,
  categoryCounts,
  cityRiskIndex,
  resolutionSlaRate,
} from '@/lib/intelligence'
import {
  cn,
  formatDate,
  formatNumber,
  priorityScore,
  relativeTime,
} from '@/lib/utils'

interface KpiCardProps {
  label: string
  value: string
  subtext: string
  icon: typeof FileText
  accent: string
  spark: number[]
  delta?: number
  deltaLabel?: string
  to: string
}

function KpiCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent,
  spark,
  delta,
  deltaLabel,
  to,
}: KpiCardProps) {
  return (
    <Link
      to={to}
      className="group panel flex min-h-[113px] flex-col justify-between overflow-hidden p-3.5 transition-all duration-200 hover:border-white/[0.13] hover:bg-ink-800/95"
    >
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[9.5px] font-medium uppercase tracking-[0.105em] text-slate-500">
            {label}
          </div>
          <div className="num mt-2 text-[27px] font-medium leading-none text-slate-100">{value}</div>
        </div>
        <span
          className="grid h-7 w-7 place-items-center rounded-md border"
          style={{ color: accent, borderColor: `${accent}22`, backgroundColor: `${accent}0D` }}
        >
          <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
        </span>
      </div>
      <div className="mt-2 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            {typeof delta === 'number' && (
              <span
                className={cn(
                  'flex items-center gap-0.5 font-mono text-[8px]',
                  delta >= 0 ? 'text-civic-amber' : 'text-civic-green',
                )}
              >
                {delta >= 0 ? (
                  <ArrowUpRight className="h-2.5 w-2.5" />
                ) : (
                  <ArrowDownRight className="h-2.5 w-2.5" />
                )}
                {Math.abs(delta)}%
              </span>
            )}
            <span className="truncate text-[8.5px] text-slate-600">{deltaLabel ?? subtext}</span>
          </div>
          <div className="mt-1 truncate text-[8px] text-slate-700">{subtext}</div>
        </div>
        <Sparkline data={spark} color={accent} width={66} height={22} />
      </div>
    </Link>
  )
}

function WeeklyResolutionBars({ data }: { data: number[] }) {
  const max = Math.max(...data, 4)
  return (
    <div className="flex h-[72px] items-end gap-1.5">
      {data.map((value, index) => (
        <div key={index} className="group flex flex-1 flex-col items-center justify-end gap-1">
          <span className="font-mono text-[7px] text-slate-600 opacity-0 transition group-hover:opacity-100">
            {value}
          </span>
          <div
            className="w-full rounded-t-[2px] transition-all duration-300 group-hover:opacity-100"
            style={{
              height: `${Math.max(5, (value / max) * 52)}px`,
              backgroundColor: '#34D399',
              opacity: 0.22 + (index / data.length) * 0.45,
            }}
            title={`${value} reports resolved`}
          />
        </div>
      ))}
    </div>
  )
}

export function DashboardOverview() {
  const { issues, teams, isLoading, city } = useCivicData()
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)
  const [exported, setExported] = useState(false)

  const metrics = useMemo(() => {
    const open = issues.filter((issue) => issue.status !== 'Resolved')
    const critical = open
      .filter((issue) => issue.severity === 'critical')
      .sort((a, b) => priorityScore(b) - priorityScore(a))
    const resolved = issues.filter((issue) => issue.status === 'Resolved')
    const trend = buildCityTrend(issues, 30)
    const windows = trendWindows(trend)
    const clusters = buildClusters(open)
    const categories = categoryCounts(issues)
    const availableTeams = teams.filter((team) => team.status === 'Available')
    const slaRate = resolutionSlaRate(issues)
    const avgResolution = averageResolution(issues)
    const risk = cityRiskIndex(issues, trend)
    const priorityQueue = [...open]
      .sort((a, b) => priorityScore(b) - priorityScore(a))
      .slice(0, 4)
    return {
      open,
      critical,
      resolved,
      trend,
      windows,
      clusters,
      categories,
      availableTeams,
      slaRate,
      avgResolution,
      risk,
      priorityQueue,
    }
  }, [issues, teams])

  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId) ?? null
  const topCluster = metrics.clusters[0]
  const additionalClusters = metrics.clusters.slice(1, 3)
  const reportSeries = metrics.trend.slice(-14).map((point) => point.reported)
  const criticalSeries = metrics.trend.slice(-14).map((point) => point.critical)
  const resolvedSeries = metrics.trend.slice(-14).map((point) => point.resolved)
  const totalDelta = windowDelta(metrics.trend.map((point) => point.reported))
  const resolvedDelta = windowDelta(metrics.trend.map((point) => point.resolved))
  const unresolvedPercent = Math.round((metrics.open.length / Math.max(issues.length, 1)) * 100)

  const exportBrief = () => {
    const lines = [
      'CivicOS — City Operations Brief',
      `City: ${city.name} · ${city.area}`,
      `Generated: ${formatDate(new Date().toISOString(), true)}`,
      'Data source: deterministic demo dataset (illustrative)',
      '',
      'OPERATING SNAPSHOT',
      `Total reports: ${issues.length}`,
      `Open reports: ${metrics.open.length}`,
      `Critical open: ${metrics.critical.length}`,
      `Resolved: ${metrics.resolved.length}`,
      `Available crews: ${metrics.availableTeams.length} of ${teams.length}`,
      `SLA compliance: ${metrics.slaRate}%`,
      `City risk index: ${metrics.risk}/100`,
      '',
      'PRIORITY QUEUE',
      ...metrics.priorityQueue.map(
        (issue, index) =>
          `${index + 1}. ${issue.id} · ${issue.title} · ${issue.location.area} · priority ${priorityScore(issue)}`,
      ),
      '',
      'AI CITY INTELLIGENCE (SIMULATED)',
      ...(topCluster
        ? [topCluster.title, topCluster.summary, `Recommendation: ${topCluster.recommendation}`]
        : ['No recurring clusters detected in the current window.']),
      '',
      'Demo note: All figures are generated from local sample data and are not production claims.',
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'civicos-city-brief.txt'
    anchor.click()
    URL.revokeObjectURL(url)
    setExported(true)
    window.setTimeout(() => setExported(false), 2200)
  }

  if (isLoading) return <PageSkeleton />

  return (
    <div>
      <PageHeader
        eyebrow={`Operations / ${city.code}`}
        title="City Overview"
        description="A live operating picture of civic infrastructure signals, interventions and AI-detected patterns."
        meta={<LiveTag label="Telemetry synced" />}
        actions={
          <>
            <Link to="/dashboard/map">
              <Button variant="secondary" leadingIcon={<MapIcon className="h-3.5 w-3.5" />}>
                City map
              </Button>
            </Link>
            <Button
              variant="secondary"
              leadingIcon={<Download className="h-3.5 w-3.5" />}
              onClick={exportBrief}
            >
              {exported ? 'Brief exported' : 'Export brief'}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard
          label="Total reported issues"
          value={formatNumber(issues.length)}
          subtext="30-day reporting window"
          icon={FileText}
          accent="#38BDF8"
          spark={reportSeries}
          delta={totalDelta}
          deltaLabel="vs prior week"
          to="/dashboard/reports"
        />
        <KpiCard
          label="Critical issues"
          value={formatNumber(metrics.critical.length)}
          subtext="Require immediate review"
          icon={ShieldAlert}
          accent="#FB7185"
          spark={criticalSeries}
          deltaLabel={`${Math.round((metrics.critical.length / Math.max(metrics.open.length, 1)) * 100)}% of active load`}
          to="/dashboard/reports?severity=critical"
        />
        <KpiCard
          label="Resolved issues"
          value={formatNumber(metrics.resolved.length)}
          subtext="Verified close-outs"
          icon={CheckCircle2}
          accent="#34D399"
          spark={resolvedSeries}
          delta={resolvedDelta}
          deltaLabel="resolution velocity"
          to="/dashboard/reports?status=Resolved"
        />
        <KpiCard
          label="Pending issues"
          value={formatNumber(metrics.open.length)}
          subtext="Open in active register"
          icon={Clock3}
          accent="#FBBF24"
          spark={metrics.trend.slice(-14).map((point) => point.reported - point.resolved)}
          deltaLabel={`${unresolvedPercent}% unresolved`}
          to="/dashboard/reports?status=Reported"
        />
        <KpiCard
          label="Available teams"
          value={`${metrics.availableTeams.length} / ${teams.length}`}
          subtext="Ready for dispatch"
          icon={Users}
          accent="#818CF8"
          spark={[3, 4, 4, 5, 4, 5, 4, 5, 4, 4, 5, 4, 5, 4]}
          deltaLabel={`${Math.round(
            metrics.availableTeams.reduce((sum, team) => sum + team.utilization, 0) /
              Math.max(metrics.availableTeams.length, 1),
          )}% avg utilisation`}
          to="/dashboard/optimizer"
        />
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-8">
          <PanelHeader
            eyebrow="Geospatial command layer"
            title="Live city signal map"
            description="Click a marker to inspect the work order"
            action={
              <>
                <LiveTag label="Map feed" />
                <Link to="/dashboard/map">
                  <TextLink>Expand map</TextLink>
                </Link>
              </>
            }
          />
          <div className="h-[386px]">
            <CityMap
              issues={issues}
              selectedId={selectedIssueId}
              onSelect={(issue) => setSelectedIssueId(issue.id)}
            />
          </div>
        </Panel>

        <Panel className="flex flex-col overflow-hidden xl:col-span-4">
          <PanelHeader
            eyebrow="Priority queue"
            title="Critical interventions"
            action={
              <span className="rounded border border-civic-rose/18 bg-civic-rose/[0.06] px-1.5 py-0.5 font-mono text-[8px] text-civic-rose/85">
                {metrics.critical.length} OPEN
              </span>
            }
          />
          <div className="divide-y divide-white/[0.05]">
            {metrics.priorityQueue.map((issue, index) => (
              <button
                key={issue.id}
                onClick={() => setSelectedIssueId(issue.id)}
                className="group relative flex w-full items-start gap-2.5 px-4 py-3 text-left transition hover:bg-white/[0.025]"
              >
                <span
                  className="absolute bottom-2 left-0 top-2 w-[2px] rounded-r"
                  style={{
                    backgroundColor: SEVERITY_META[issue.severity].color,
                    opacity: index === 0 ? 0.85 : 0.32,
                  }}
                />
                <span className="mt-0.5">
                  <CategoryIcon category={issue.category} size="sm" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span
                      className="font-mono text-[7.5px] uppercase tracking-[0.08em]"
                      style={{ color: SEVERITY_META[issue.severity].color }}
                    >
                      {issue.id} · {issue.severity}
                    </span>
                    <span className="ml-auto shrink-0 font-mono text-[7px] text-slate-700">
                      {relativeTime(issue.reportedAt)}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[10.5px] font-medium leading-snug text-slate-300 group-hover:text-slate-100">
                    {issue.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 text-[8.5px] text-slate-600">
                    {issue.location.area}
                    <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                    <span className="truncate">{issue.location.address.split(',')[1]?.trim()}</span>
                  </span>
                </span>
                <ArrowRight className="mt-1.5 h-3 w-3 shrink-0 text-slate-700 transition group-hover:text-slate-400" />
              </button>
            ))}
          </div>

          <div className="mt-auto border-t border-white/[0.055] px-4 py-3">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                <Activity className="h-2.5 w-2.5 text-civic-rose/70" />
                Recurring risk areas
              </span>
              <Link to="/dashboard/intelligence" className="text-[8px] text-civic-cyan/60 hover:text-civic-cyan">
                View all
              </Link>
            </div>
            <div className="space-y-1.5">
              {metrics.clusters.slice(0, 2).map((cluster) => (
                <div
                  key={cluster.id}
                  className="flex items-center justify-between rounded border border-white/[0.05] bg-white/[0.014] px-2.5 py-1.5"
                >
                  <span className="flex items-center gap-1.5 text-[9px] text-slate-500">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[cluster.category].color }}
                    />
                    {cluster.area} · {CATEGORY_META[cluster.category].shortLabel}
                  </span>
                  <span className="font-mono text-[7.5px] text-slate-600">
                    {cluster.count} linked
                  </span>
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-7">
          <PanelHeader
            eyebrow="Report velocity"
            title="Civic signal trends"
            description="Reported vs resolved · 30 days"
            action={
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-[8px] text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-civic-cyan" /> Reported
                </span>
                <span className="flex items-center gap-1.5 text-[8px] text-slate-500">
                  <span className="h-1.5 w-1.5 rounded-full bg-civic-green" /> Resolved
                </span>
              </div>
            }
          />
          <div className="px-4 pb-1 pt-3">
            <div className="mb-1 flex items-end gap-3">
              <span className="num text-[23px] font-medium leading-none text-slate-100">
                {metrics.windows.recentReports}
              </span>
              <span className="pb-0.5 text-[9px] text-slate-600">reports in last 7 days</span>
              <span
                className={cn(
                  'mb-0.5 flex items-center gap-0.5 font-mono text-[8px]',
                  totalDelta >= 0 ? 'text-civic-amber' : 'text-civic-green',
                )}
              >
                {totalDelta >= 0 ? (
                  <TrendingUp className="h-2.5 w-2.5" />
                ) : (
                  <TrendingDown className="h-2.5 w-2.5" />
                )}
                {Math.abs(totalDelta)}% vs prior week
              </span>
            </div>
            <ReportsTrendChart data={metrics.trend} height={192} showCritical />
          </div>
          <div className="grid grid-cols-3 divide-x divide-white/[0.055] border-t border-white/[0.055]">
            {[
              ['Critical signals', metrics.critical.length, '#FB7185'],
              ['Avg. reports / day', Math.round(issues.length / 30), '#38BDF8'],
              ['Resolution rate', `${Math.round((metrics.resolved.length / issues.length) * 100)}%`, '#34D399'],
            ].map(([label, value, color]) => (
              <div key={String(label)} className="px-4 py-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: String(color) }} />
                  <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-600">
                    {label}
                  </span>
                </div>
                <div className="num mt-1 text-[13px] text-slate-300">{value}</div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="xl:col-span-5">
          <PanelHeader
            eyebrow="Composition"
            title="Issues by category"
            description="All reports in window"
            action={<DemoTag />}
          />
          <div className="flex items-center gap-3 px-4 py-4">
            <CategoryDonut
              data={metrics.categories.map((item) => ({
                label: item.label,
                value: item.value,
                color: item.color,
              }))}
              total={issues.length}
              size={155}
            />
            <div className="min-w-0 flex-1 space-y-2">
              {metrics.categories.map((item) => {
                const percent = Math.round((item.value / Math.max(issues.length, 1)) * 100)
                return (
                  <div key={item.category} className="group">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: item.color }}
                        />
                        <span className="truncate text-[9px] text-slate-400">{item.label}</span>
                      </span>
                      <span className="num shrink-0 text-[9px] text-slate-500">{item.value}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${percent}%`, backgroundColor: item.color, opacity: 0.6 }}
                        />
                      </div>
                      <span className="w-6 text-right font-mono text-[6.5px] text-slate-700">
                        {percent}%
                      </span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="grid grid-cols-3 divide-x divide-white/[0.055] border-t border-white/[0.055]">
            <div className="px-3 py-2.5">
              <div className="label text-[7px]">Top category</div>
              <div className="mt-1 text-[9.5px] text-slate-400">
                {[...metrics.categories].sort((a, b) => b.value - a.value)[0]?.label}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="label text-[7px]">High severity</div>
              <div className="num mt-1 text-[12px] text-slate-300">
                {issues.filter((issue) => issue.severity === 'high').length}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="label text-[7px]">Low priority</div>
              <div className="num mt-1 text-[12px] text-slate-300">
                {issues.filter((issue) => issue.severity === 'low').length}
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-8">
          <PanelHeader
            eyebrow="City intelligence · simulated analysis"
            title="AI City Intelligence"
            description="Patterns derived from the current report register"
            action={
              <Link to="/dashboard/intelligence">
                <TextLink>Open City Brain</TextLink>
              </Link>
            }
          />
          {topCluster ? (
            <div className="p-4 sm:p-5">
              <div className="flex flex-col gap-5 md:flex-row">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded border border-civic-rose/15 bg-civic-rose/[0.05] px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.1em] text-civic-rose/75">
                      <span className="relative flex h-1 w-1">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-rose/70" />
                        <span className="relative inline-flex h-1 w-1 rounded-full bg-civic-rose" />
                      </span>
                      {topCluster.kind === 'escalating' ? 'Escalating pattern' : 'Recurring pattern'}
                    </span>
                    <span className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.09em] text-slate-500">
                      {topCluster.issueIds.length} linked reports
                    </span>
                    <span className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.09em] text-slate-500">
                      {topCluster.confidence}% confidence
                    </span>
                  </div>
                  <h3 className="mt-3.5 text-[19px] font-medium leading-snug tracking-[-0.035em] text-slate-100">
                    {topCluster.title}
                  </h3>
                  <p className="mt-2 max-w-[560px] text-[11px] leading-[1.75] text-slate-400">
                    {topCluster.summary}
                  </p>
                  <div className="mt-3.5 rounded-md border border-civic-cyan/[0.12] bg-civic-cyan/[0.022] px-3 py-2.5">
                    <div className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.11em] text-civic-cyan/60">
                      <Sparkles className="h-2.5 w-2.5" />
                      Recommended intervention
                    </div>
                    <p className="mt-1.5 text-[9.5px] leading-relaxed text-slate-500">
                      {topCluster.recommendation}
                    </p>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Link to={`/dashboard/intelligence?area=${encodeURIComponent(topCluster.area)}`}>
                      <Button variant="secondary" size="sm" trailingIcon={<ArrowRight className="h-3 w-3" />}>
                        Inspect evidence
                      </Button>
                    </Link>
                    <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                      Simulated prediction · verify before action
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-row items-start gap-4 border-t border-white/[0.055] pt-4 md:w-[188px] md:flex-col md:border-l md:border-t-0 md:pl-5 md:pt-0">
                  <div className="flex items-center gap-3">
                    <ScoreRing value={topCluster.riskScore} size={63} strokeWidth={4} color="#FB7185" label="Risk" />
                    <div>
                      <div className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                        Cluster risk index
                      </div>
                      <div className="mt-1 text-[9px] leading-relaxed text-slate-500">
                        Priority score within the active portfolio
                      </div>
                    </div>
                  </div>
                  <div className="mt-1 w-full space-y-2">
                    <div className="flex items-center justify-between text-[8.5px]">
                      <span className="text-slate-600">People in radius</span>
                      <span className="num text-slate-400">
                        {formatNumber(topCluster.affectedPeople)}
                      </span>
                    </div>
                    <MeterBar value={topCluster.riskScore} color="#FB7185" />
                    <div className="flex items-center justify-between text-[8.5px]">
                      <span className="text-slate-600">Momentum</span>
                      <span className="font-mono text-civic-rose/80">
                        {topCluster.momentum > 0 ? '+' : ''}
                        {topCluster.momentum}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-auto hidden w-full border-t border-white/[0.055] pt-2.5 md:block">
                    <div className="mb-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-700">
                      Other active patterns
                    </div>
                    {additionalClusters.map((cluster) => (
                      <Link
                        key={cluster.id}
                        to={`/dashboard/intelligence?area=${encodeURIComponent(cluster.area)}`}
                        className="group flex items-center gap-1.5 py-1"
                      >
                        <span
                          className="h-1 w-1 shrink-0 rounded-full"
                          style={{ backgroundColor: CATEGORY_META[cluster.category].color }}
                        />
                        <span className="truncate text-[8.5px] text-slate-500 group-hover:text-slate-300">
                          {cluster.area} · {CATEGORY_META[cluster.category].shortLabel}
                        </span>
                        <ArrowRight className="ml-auto h-2 w-2 shrink-0 text-slate-700" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-8 text-center text-slate-500">No recurring clusters in this window.</div>
          )}
          <div className="flex items-center justify-between border-t border-white/[0.055] bg-white/[0.012] px-4 py-2">
            <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-amber/50">
              <ShieldAlert className="h-2.5 w-2.5" /> Simulated intelligence · evidence-bound
            </span>
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
              City risk index {metrics.risk}/100
            </span>
          </div>
        </Panel>

        <Panel className="xl:col-span-4">
          <PanelHeader
            eyebrow="Service performance"
            title="Resolution performance"
            description="Verified outcomes"
            action={
              <span className="flex items-center gap-1 font-mono text-[8px] text-civic-green/75">
                <Activity className="h-2.5 w-2.5" />
                {metrics.slaRate}% SLA
              </span>
            }
          />
          <div className="p-4">
            <div className="flex items-center gap-4">
              <ScoreRing
                value={metrics.slaRate}
                size={72}
                strokeWidth={5}
                color={metrics.slaRate >= 65 ? '#34D399' : '#FBBF24'}
                label="SLA"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[10px] text-slate-500">Resolved within SLA</div>
                <div className="mt-1 flex items-baseline gap-1.5">
                  <span className="num text-[21px] text-slate-100">
                    {formatNumber(metrics.resolved.length)}
                  </span>
                  <span className="text-[8px] text-slate-600">closed work orders</span>
                </div>
                <div className="mt-2 flex items-center gap-1.5 text-[8.5px] text-slate-600">
                  <Wrench className="h-2.5 w-2.5" />
                  Avg. resolution {metrics.avgResolution}h
                </div>
              </div>
            </div>

            <div className="mt-4 border-t border-white/[0.055] pt-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                  Resolved · last 7 days
                </span>
                <span className="font-mono text-[7px] text-slate-700">
                  {metrics.windows.recentResolved} total
                </span>
              </div>
              <WeeklyResolutionBars data={metrics.trend.slice(-7).map((point) => point.resolved)} />
              <div className="mt-1 flex justify-between font-mono text-[6.5px] text-slate-800">
                {metrics.trend.slice(-7).map((point) => (
                  <span key={point.date}>{point.label.split(' ')[0]}</span>
                ))}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-1.5">
              <div className="rounded border border-white/[0.055] bg-white/[0.014] px-2.5 py-2">
                <div className="label text-[6.5px]">Avg response</div>
                <div className="num mt-1 text-[13px] text-slate-300">
                  {metrics.trend.slice(-7)[0]?.avgResponse ?? 8.4}
                  <span className="text-[8px] text-slate-600">h</span>
                </div>
              </div>
              <div className="rounded border border-white/[0.055] bg-white/[0.014] px-2.5 py-2">
                <div className="label text-[6.5px]">SLA target</div>
                <div className="num mt-1 text-[13px] text-slate-300">
                  72<span className="text-[8px] text-slate-600">%</span>
                </div>
              </div>
            </div>
          </div>
        </Panel>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] pt-3">
        <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-700">
          Generated {formatDate(new Date().toISOString(), true)} · {city.name} command scope · Deterministic demo data
        </span>
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1.5 text-[8px] text-slate-600">
            <CheckCircle2 className="h-2.5 w-2.5 text-civic-green/60" /> All systems nominal
          </span>
          <span className="flex items-center gap-1.5 text-[8px] text-slate-600">
            <ExternalLink className="h-2.5 w-2.5" /> API-ready
          </span>
        </div>
      </div>

      <IssueDrawer issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
    </div>
  )
}
