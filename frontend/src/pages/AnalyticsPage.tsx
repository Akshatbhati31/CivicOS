import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock3,
  Download,
  Gauge,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Wrench,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { DemoTag } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/Form'
import { Sparkline } from '@/components/ui/Sparkline'
import { ScoreRing } from '@/components/ui/ScoreRing'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { PageSkeleton } from '@/components/ui/States'
import { ReportsTrendChart } from '@/components/charts/TrendChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { useCivicData } from '@/context/CivicDataContext'
import {
  CATEGORY_META,
  CATEGORY_ORDER,
  SEVERITY_META,
  STATUS_META,
  STATUS_ORDER,
} from '@/data/constants'
import {
  buildCityTrend,
  severityCounts,
  statusCounts,
} from '@/lib/analytics'
import {
  averageResolution,
  buildClusters,
  categoryCounts,
  cityRiskIndex,
  resolutionSlaRate,
  wardPerformance,
} from '@/lib/intelligence'
import {
  cn,
  downloadCsv,
  formatCurrency,
  formatNumber,
  priorityScore,
} from '@/lib/utils'

type RangeKey = '7' | '14' | '30'

const RANGE_OPTIONS: Array<{ value: RangeKey; label: string }> = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
]

function delta(current: number, previous: number): number | undefined {
  if (!previous) return undefined
  return Math.round(((current - previous) / previous) * 100)
}

export function AnalyticsPage() {
  const { issues, isLoading } = useCivicData()
  const [range, setRange] = useState<RangeKey>('30')

  const data = useMemo(() => {
    const trend30 = buildCityTrend(issues, 30)
    const rangeDays = Number(range)
    const trend = trend30.slice(-rangeDays)
    const previous = trend30.slice(-(rangeDays * 2), -rangeDays)
    const sum = (points: typeof trend, key: 'reported' | 'resolved' | 'critical') =>
      points.reduce((total, point) => total + point[key], 0)

    const reported = sum(trend, 'reported')
    const resolved = sum(trend, 'resolved')
    const critical = sum(trend, 'critical')
    const previousReported = sum(previous, 'reported')
    const previousResolved = sum(previous, 'resolved')
    const previousCritical = sum(previous, 'critical')

    const severity = severityCounts(issues)
    const statuses = statusCounts(issues)
    const wards = wardPerformance(issues)
    const clusters = buildClusters(issues.filter((issue) => issue.status !== 'Resolved'))
    const categories = categoryCounts(issues)

    const economics = CATEGORY_ORDER.map((category) => {
      const subset = issues.filter((issue) => issue.category === category)
      const resolvedCount = subset.filter((issue) => issue.status === 'Resolved').length
      return {
        category,
        label: CATEGORY_META[category].label,
        color: CATEGORY_META[category].color,
        reports: subset.length,
        open: subset.length - resolvedCount,
        critical: subset.filter((issue) => issue.severity === 'critical').length,
        avgCost:
          subset.reduce((total, issue) => total + issue.estimate.cost, 0) /
          Math.max(subset.length, 1),
        avgHours:
          subset.reduce((total, issue) => total + issue.estimate.hours, 0) /
          Math.max(subset.length, 1),
        resolutionRate: Math.round((resolvedCount / Math.max(subset.length, 1)) * 100),
      }
    })

    return {
      trend,
      trend30,
      reported,
      resolved,
      critical,
      reportedDelta: delta(reported, previousReported),
      resolvedDelta: delta(resolved, previousResolved),
      criticalDelta: delta(critical, previousCritical),
      severity,
      statuses,
      wards,
      clusters,
      categories,
      economics,
      slaRate: resolutionSlaRate(issues),
      avgResolution: averageResolution(issues),
      riskIndex: cityRiskIndex(issues, trend30),
      totalIssues: issues.length,
      openIssues: issues.filter((issue) => issue.status !== 'Resolved').length,
      resolvedIssues: issues.filter((issue) => issue.status === 'Resolved').length,
    }
  }, [issues, range])

  const exportAnalytics = () => {
    downloadCsv('civicos-analytics-register.csv', [
      [
        'Report ID',
        'Category',
        'Severity',
        'Status',
        'Area',
        'Ward',
        'Zone',
        'Reported at',
        'Resolved at',
        'Resolution hours',
        'SLA hours',
        'Within SLA',
        'Priority score',
        'Estimated cost (INR)',
        'Estimated hours',
        'Affected people',
      ],
      ...issues.map((issue) => {
        const hours = issue.resolvedAt
          ? Math.max(
              0,
              (new Date(issue.resolvedAt).getTime() - new Date(issue.reportedAt).getTime()) /
                3_600_000,
            )
          : null
        return [
          issue.id,
          CATEGORY_META[issue.category].label,
          issue.severity,
          issue.status,
          issue.location.area,
          issue.location.ward,
          issue.location.zone,
          issue.reportedAt,
          issue.resolvedAt ?? '',
          hours === null ? '' : Math.round(hours * 10) / 10,
          issue.estimate.slaHours,
          hours === null ? '' : hours <= issue.estimate.slaHours ? 'Yes' : 'No',
          priorityScore(issue),
          issue.estimate.cost,
          issue.estimate.hours,
          issue.impact.affectedPeople,
        ]
      }),
    ])
  }

  if (isLoading) return <PageSkeleton />

  const severityData = (['critical', 'high', 'medium', 'low'] as const).map((severity) => ({
    label: SEVERITY_META[severity].label,
    value: data.severity[severity],
    color: SEVERITY_META[severity].color,
  }))

  const kpis = [
    {
      label: 'Reports in window',
      value: formatNumber(data.reported),
      note: `last ${range} days`,
      icon: BarChart3,
      color: '#38BDF8',
      spark: data.trend30.slice(-14).map((point) => point.reported),
      delta: data.reportedDelta,
    },
    {
      label: 'Resolved in window',
      value: formatNumber(data.resolved),
      note: 'verified close-outs',
      icon: CheckCircle2,
      color: '#34D399',
      spark: data.trend30.slice(-14).map((point) => point.resolved),
      delta: data.resolvedDelta,
    },
    {
      label: 'Critical signals',
      value: formatNumber(data.critical),
      note: 'reported in window',
      icon: ShieldAlert,
      color: '#FB7185',
      spark: data.trend30.slice(-14).map((point) => point.critical),
      delta: data.criticalDelta,
    },
    {
      label: 'Avg. resolution',
      value: `${data.avgResolution}h`,
      note: 'closed work orders',
      icon: Clock3,
      color: '#FBBF24',
      spark: data.trend30.slice(-14).map((point) => point.avgResponse),
      delta: undefined,
    },
    {
      label: 'SLA compliance',
      value: `${data.slaRate}%`,
      note: 'resolved within window',
      icon: Gauge,
      color: '#A78BFA',
      spark: data.trend30.slice(-14).map((point) => point.reported - point.critical),
      delta: undefined,
    },
  ]

  const insightItems = [
    {
      label: 'Highest workload',
      value: data.wards[0]?.area ?? '—',
      detail: `${data.wards[0]?.issues ?? 0} reports · ${data.wards[0]?.critical ?? 0} critical`,
      color: '#38BDF8',
    },
    {
      label: 'Best closure rate',
      value:
        [...data.wards].filter((ward) => ward.issues >= 5).sort((a, b) => b.resolutionRate - a.resolutionRate)[0]
          ?.area ?? '—',
      detail: `${[...data.wards].filter((ward) => ward.issues >= 5).sort((a, b) => b.resolutionRate - a.resolutionRate)[0]?.resolutionRate ?? 0}% of reports resolved`,
      color: '#34D399',
    },
    {
      label: 'Recurring patterns',
      value: String(data.clusters.length),
      detail: `${data.clusters.reduce((sum, cluster) => sum + cluster.count, 0)} signals linked`,
      color: '#818CF8',
    },
    {
      label: 'City risk index',
      value: `${data.riskIndex}/100`,
      detail: `${data.openIssues} open work orders in register`,
      color: '#FB7185',
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Intelligence / Analytics"
        title="City Analytics"
        description="Service performance, spatial workload and repair economics across the current Bengaluru Metro register."
        meta={<DemoTag className="ml-1" />}
        actions={
          <>
            <SegmentedControl
              options={RANGE_OPTIONS}
              value={range}
              onChange={setRange}
              className="hidden sm:inline-flex"
            />
            <Button
              variant="secondary"
              leadingIcon={<Download className="h-3.5 w-3.5" />}
              onClick={exportAnalytics}
            >
              Export dataset
            </Button>
          </>
        }
      />

      <div className="mb-3 flex items-center justify-between sm:hidden">
        <SegmentedControl options={RANGE_OPTIONS} value={range} onChange={setRange} />
        <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
          Window
        </span>
      </div>

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-3 xl:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="panel p-3.5">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-[8.5px] font-medium uppercase tracking-[0.115em] text-slate-500">
                    {kpi.label}
                  </div>
                  <div className="num mt-2 text-[23px] font-medium leading-none text-slate-100">
                    {kpi.value}
                  </div>
                </div>
                <span
                  className="grid h-7 w-7 place-items-center rounded-md border"
                  style={{
                    color: kpi.color,
                    borderColor: `${kpi.color}22`,
                    backgroundColor: `${kpi.color}0D`,
                  }}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {typeof kpi.delta === 'number' && (
                      <span
                        className={cn(
                          'flex items-center gap-0.5 font-mono text-[8px]',
                          kpi.delta >= 0 ? 'text-civic-amber' : 'text-civic-green',
                        )}
                      >
                        {kpi.delta >= 0 ? (
                          <TrendingUp className="h-2.5 w-2.5" />
                        ) : (
                          <TrendingDown className="h-2.5 w-2.5" />
                        )}
                        {Math.abs(kpi.delta)}%
                      </span>
                    )}
                    <span className="truncate text-[8px] text-slate-600">{kpi.note}</span>
                  </div>
                  {typeof kpi.delta === 'number' && (
                    <div className="mt-0.5 text-[7px] text-slate-700">vs prior period</div>
                  )}
                </div>
                <Sparkline data={kpi.spark} color={kpi.color} width={60} height={21} />
              </div>
            </div>
          )
        })}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-8">
          <PanelHeader
            eyebrow={`Reporting & resolution · last ${range} days`}
            title="Civic signal velocity"
            description="Reported vs resolved with critical overlay"
            action={
              <div className="flex items-center gap-3">
                {[
                  ['Reported', '#38BDF8'],
                  ['Resolved', '#34D399'],
                  ['Critical', '#FB7185'],
                ].map(([label, color]) => (
                  <span key={label} className="flex items-center gap-1.5 text-[8px] text-slate-500">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
                    {label}
                  </span>
                ))}
              </div>
            }
          />
          <div className="px-4 pt-4">
            <div className="mb-2 flex flex-wrap items-end gap-x-5 gap-y-2">
              <div>
                <span className="num text-[26px] font-medium leading-none text-slate-100">
                  {data.reported}
                </span>
                <span className="ml-2 text-[9px] text-slate-600">reports</span>
              </div>
              <div>
                <span className="num text-[16px] text-civic-green">{data.resolved}</span>
                <span className="ml-1.5 text-[8px] text-slate-600">resolved</span>
              </div>
              <div>
                <span className="num text-[16px] text-civic-rose">{data.critical}</span>
                <span className="ml-1.5 text-[8px] text-slate-600">critical</span>
              </div>
              <div className="ml-auto flex items-center gap-2 font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-700">
                <span className="h-2 w-2 rounded-full bg-civic-cyan/50" />
                {Math.round((data.resolved / Math.max(data.reported, 1)) * 100)}% throughput
              </div>
            </div>
            <ReportsTrendChart data={data.trend} height={278} showCritical />
          </div>
          <div className="grid grid-cols-3 divide-x divide-white/[0.055] border-t border-white/[0.055]">
            {[
              ['Open register', formatNumber(data.openIssues), '#FBBF24'],
              ['Closed register', formatNumber(data.resolvedIssues), '#34D399'],
              ['Avg. priority', data.openIssues ? String(Math.round(issues.filter((issue) => issue.status !== 'Resolved').reduce((sum, issue) => sum + priorityScore(issue), 0) / data.openIssues)) : '—', '#FB7185'],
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

        <Panel className="xl:col-span-4">
          <PanelHeader
            eyebrow="Risk composition"
            title="Severity & workflow mix"
            description="Current register"
          />
          <div className="flex items-center gap-3 px-4 pt-4">
            <CategoryDonut data={severityData} total={data.totalIssues} size={140} />
            <div className="min-w-0 flex-1 space-y-2">
              {severityData.map((severity) => {
                const percent = Math.round((severity.value / Math.max(data.totalIssues, 1)) * 100)
                return (
                  <div key={severity.label}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 text-[9px] text-slate-400">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: severity.color }}
                        />
                        {severity.label}
                      </span>
                      <span className="num text-[9px] text-slate-500">{severity.value}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-1.5">
                      <div className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${percent}%`,
                            backgroundColor: severity.color,
                            opacity: 0.62,
                          }}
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
          <div className="mx-4 mt-4 border-t border-white/[0.055] pt-3">
            <div className="mb-2 font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
              Workflow distribution
            </div>
            <div className="space-y-1.5">
              {STATUS_ORDER.map((status) => {
                const count = data.statuses[
                  status === 'In Progress'
                    ? 'inProgress'
                    : (status.toLowerCase() as 'reported' | 'verified' | 'assigned' | 'resolved')
                ]
                const percent = Math.round((count / Math.max(data.totalIssues, 1)) * 100)
                return (
                  <div key={status} className="flex items-center gap-2">
                    <span className="w-[58px] shrink-0 text-[8px] text-slate-500">{status}</span>
                    <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: STATUS_META[status].color,
                          opacity: 0.58,
                        }}
                      />
                    </div>
                    <span className="num w-5 text-right text-[8px] text-slate-500">{count}</span>
                  </div>
                )
              })}
            </div>
          </div>
          <div className="mt-auto flex items-center justify-between border-t border-white/[0.055] bg-white/[0.012] px-4 py-2">
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-600">
              Resolution rate {Math.round((data.resolvedIssues / Math.max(data.totalIssues, 1)) * 100)}%
            </span>
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
              Demo register
            </span>
          </div>
        </Panel>
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="overflow-hidden xl:col-span-7">
          <PanelHeader
            eyebrow="Spatial performance"
            title="Ward workload & closure"
            description={`${data.wards.length} operational areas`}
            action={<DemoTag />}
          />
          <div className="max-h-[358px] overflow-y-auto">
            <table className="w-full text-left">
              <thead className="sticky top-0 z-10 bg-[#0b121d]">
                <tr className="border-b border-white/[0.06]">
                  {['Area', 'Reports', 'Open', 'Critical', 'Priority', 'Resolution'].map((label) => (
                    <th
                      key={label}
                      className={cn(
                        'px-3 py-2 font-mono text-[6.5px] font-medium uppercase tracking-[0.12em] text-slate-600',
                        ['Reports', 'Open', 'Critical', 'Priority'].includes(label) && 'text-right',
                        label === 'Resolution' && 'w-[116px]',
                      )}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {data.wards.map((ward) => (
                  <tr key={ward.area} className="group transition hover:bg-white/[0.022]">
                    <td className="px-3 py-2">
                      <Link
                        to={`/dashboard/reports?q=${encodeURIComponent(ward.area)}`}
                        className="group/link flex items-center gap-1.5"
                      >
                        <span className="h-1 w-1 rounded-full bg-civic-cyan/50" />
                        <span className="text-[9.5px] text-slate-300 group-hover/link:text-civic-cyan">
                          {ward.area}
                        </span>
                        <ArrowRight className="h-2.5 w-2.5 text-slate-700 opacity-0 transition group-hover:opacity-100" />
                      </Link>
                    </td>
                    <td className="num px-3 py-2 text-right text-[9px] text-slate-400">{ward.issues}</td>
                    <td className="num px-3 py-2 text-right text-[9px] text-slate-400">
                      {ward.issues - ward.resolved}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span
                        className={cn(
                          'num text-[9px]',
                          ward.critical > 0 ? 'text-civic-rose/85' : 'text-slate-600',
                        )}
                      >
                        {ward.critical}
                      </span>
                    </td>
                    <td className="num px-3 py-2 text-right text-[9px] text-slate-400">
                      {ward.avgPriority}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-1.5">
                        <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/[0.055]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${ward.resolutionRate}%`,
                              backgroundColor:
                                ward.resolutionRate >= 50
                                  ? '#34D399'
                                  : ward.resolutionRate >= 30
                                    ? '#FBBF24'
                                    : '#FB7185',
                              opacity: 0.62,
                            }}
                          />
                        </div>
                        <span className="w-6 text-right font-mono text-[7px] text-slate-500">
                          {ward.resolutionRate}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.055] bg-white/[0.012] px-3.5 py-2">
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
              Resolution = closed / total reports in area
            </span>
            <Link to="/dashboard/reports" className="text-[8px] text-civic-cyan/65 hover:text-civic-cyan">
              Open register
            </Link>
          </div>
        </Panel>

        <Panel className="xl:col-span-5">
          <PanelHeader
            eyebrow="Composition"
            title="Category distribution"
            description="All reports"
            action={<DemoTag />}
          />
          <div className="flex items-center gap-3 px-4 py-4">
            <CategoryDonut
              data={data.categories.map((item) => ({
                label: item.label,
                value: item.value,
                color: item.color,
              }))}
              total={data.totalIssues}
              size={155}
            />
            <div className="min-w-0 flex-1 space-y-2">
              {data.categories.map((item) => {
                const percent = Math.round((item.value / Math.max(data.totalIssues, 1)) * 100)
                return (
                  <div key={item.category}>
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
          <div className="border-t border-white/[0.055] px-4 py-3">
            <div className="mb-2 font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
              Critical concentration by category
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[...data.economics]
                .sort((a, b) => b.critical - a.critical)
                .slice(0, 3)
                .map((item) => (
                  <div
                    key={item.category}
                    className="rounded border border-white/[0.055] bg-white/[0.014] px-2 py-1.5"
                  >
                    <div className="truncate text-[7.5px] text-slate-500">{item.label}</div>
                    <div className="num mt-1 text-[13px] text-slate-300">{item.critical}</div>
                  </div>
                ))}
            </div>
          </div>
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="xl:col-span-4">
          <PanelHeader
            eyebrow="Service performance"
            title="Resolution quality"
            description="Current register"
          />
          <div className="flex items-center gap-4 p-4">
            <ScoreRing
              value={data.slaRate}
              size={80}
              strokeWidth={5}
              color={data.slaRate >= 65 ? '#34D399' : '#FBBF24'}
              label="SLA"
            />
            <div className="min-w-0 flex-1">
              <div className="text-[10px] text-slate-500">Resolved within SLA</div>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="num text-[22px] text-slate-100">{data.slaRate}%</span>
                <span className="text-[8px] text-slate-600">compliance</span>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[8.5px] text-slate-600">
                <Wrench className="h-2.5 w-2.5" /> Avg. resolution {data.avgResolution}h
              </div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-1.5 px-4 pb-4">
            <div className="rounded-md border border-white/[0.06] bg-white/[0.014] px-2.5 py-2">
              <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                Closed orders
              </div>
              <div className="num mt-1 text-[14px] text-slate-300">
                {formatNumber(data.resolvedIssues)}
              </div>
            </div>
            <div className="rounded-md border border-white/[0.06] bg-white/[0.014] px-2.5 py-2">
              <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                City risk index
              </div>
              <div className="num mt-1 text-[14px] text-civic-rose/80">{data.riskIndex}/100</div>
            </div>
          </div>
          <div className="border-t border-white/[0.055] p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                Resolved · last 7 days
              </span>
              <span className="font-mono text-[7px] text-slate-700">
                {data.trend30.slice(-7).reduce((sum, point) => sum + point.resolved, 0)} close-outs
              </span>
            </div>
            <div className="flex h-[52px] items-end gap-1">
              {data.trend30.slice(-7).map((point) => {
                const max = Math.max(...data.trend30.slice(-7).map((entry) => entry.resolved), 1)
                return (
                  <div key={point.date} className="group flex flex-1 flex-col items-center justify-end gap-1">
                    <span className="font-mono text-[6.5px] text-slate-600 opacity-0 transition group-hover:opacity-100">
                      {point.resolved}
                    </span>
                    <div
                      className="w-full rounded-t-[2px] bg-civic-green transition-all"
                      style={{
                        height: `${Math.max(4, (point.resolved / max) * 38)}px`,
                        opacity: 0.26 + point.resolved / Math.max(max, 1) * 0.34,
                      }}
                      title={`${point.resolved} resolved`}
                    />
                  </div>
                )
              })}
            </div>
            <div className="mt-1 flex justify-between font-mono text-[6px] text-slate-800">
              {data.trend30.slice(-7).map((point) => (
                <span key={point.date}>{point.label.split(' ')[0]}</span>
              ))}
            </div>
          </div>
        </Panel>

        <Panel className="overflow-hidden xl:col-span-8">
          <PanelHeader
            eyebrow="Unit economics"
            title="Repair cost & labor by category"
            description="Mean estimated envelope per report"
            action={<DemoTag />}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.014]">
                  {['Category', 'Reports', 'Critical', 'Resolution', 'Avg. cost', 'Avg. labor'].map((label) => (
                    <th
                      key={label}
                      className={cn(
                        'px-3.5 py-2.5 font-mono text-[6.5px] font-medium uppercase tracking-[0.12em] text-slate-600',
                        ['Reports', 'Critical', 'Avg. cost', 'Avg. labor'].includes(label) &&
                          'text-right',
                      )}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.04]">
                {data.economics.map((item) => (
                  <tr key={item.category} className="transition hover:bg-white/[0.022]">
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <CategoryIcon category={item.category} size="xs" />
                        <span className="text-[9.5px] text-slate-300">{item.label}</span>
                      </div>
                    </td>
                    <td className="num px-3.5 py-2.5 text-right text-[9px] text-slate-400">
                      {item.reports}
                    </td>
                    <td className="num px-3.5 py-2.5 text-right text-[9px] text-civic-rose/80">
                      {item.critical}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="flex items-center gap-1.5">
                        <div className="h-[3px] w-16 overflow-hidden rounded-full bg-white/[0.055]">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${item.resolutionRate}%`,
                              backgroundColor: item.color,
                              opacity: 0.62,
                            }}
                          />
                        </div>
                        <span className="num text-[8px] text-slate-500">{item.resolutionRate}%</span>
                      </div>
                    </td>
                    <td className="num px-3.5 py-2.5 text-right text-[9px] text-slate-400">
                      {formatCurrency(Math.round(item.avgCost))}
                    </td>
                    <td className="num px-3.5 py-2.5 text-right text-[9px] text-slate-400">
                      {Math.round(item.avgHours)}h
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.055] border-t border-white/[0.055] sm:grid-cols-4 sm:divide-y-0">
            {insightItems.map((insight) => (
              <div key={insight.label} className="px-3.5 py-3">
                <div className="flex items-center gap-1.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                  <span className="h-1 w-1 rounded-full" style={{ backgroundColor: insight.color }} />
                  {insight.label}
                </div>
                <div className="mt-1 truncate text-[11px] font-medium text-slate-300">{insight.value}</div>
                <div className="mt-0.5 truncate text-[7.5px] text-slate-600">{insight.detail}</div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] pt-3">
        <span className="flex items-center gap-1.5 text-[8px] text-slate-600">
          <Activity className="h-2.5 w-2.5" />
          Analytical readout generated from {data.totalIssues} demo records · {data.resolvedIssues} closed
        </span>
        <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
          Deterministic sample data · not production claims
        </span>
      </div>
    </div>
  )
}
