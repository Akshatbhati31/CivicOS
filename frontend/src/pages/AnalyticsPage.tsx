import { useMemo, useState } from 'react'
import { Download } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OverviewPresence, ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { SegmentedControl } from '@/components/ui/Form'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { PageSkeleton } from '@/components/ui/States'
import { ReportsTrendChart } from '@/components/charts/TrendChart'
import { CategoryDonut } from '@/components/charts/CategoryDonut'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, CATEGORY_ORDER } from '@/data/constants'
import { buildCityTrend, severityCounts, statusCounts } from '@/lib/analytics'
import {
  averageResolution,
  categoryCounts,
  cityRiskIndex,
  resolutionSlaRate,
  wardPerformance,
} from '@/lib/intelligence'
import {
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

export function AnalyticsPage() {
  const { issues, isLoading, selectedArea } = useCivicData()
  const [range, setRange] = useState<RangeKey>('14')

  const days = Number(range)
  const trend = useMemo(() => buildCityTrend(issues, days), [issues, days])
  const categories = useMemo(() => categoryCounts(issues), [issues])
  const severities = useMemo(() => severityCounts(issues), [issues])
  const statuses = useMemo(() => statusCounts(issues), [issues])
  const wards = useMemo(() => wardPerformance(issues), [issues])
  const sla = useMemo(() => resolutionSlaRate(issues), [issues])
  const avgRes = useMemo(() => averageResolution(issues), [issues])
  const risk = useMemo(() => cityRiskIndex(issues, trend), [issues, trend])

  const windowReported = useMemo(
    () => trend.reduce((sum, pt) => sum + pt.reported, 0),
    [trend],
  )
  const windowResolved = useMemo(
    () => trend.reduce((sum, pt) => sum + pt.resolved, 0),
    [trend],
  )

  const exportCsv = () => {
    downloadCsv('urbantiq-analytics-register.csv', [
      [
        'Report ID',
        'Title',
        'Category',
        'Severity',
        'Status',
        'Area',
        'Ward',
        'Cost (INR)',
        'Hours',
        'Priority',
      ],
      ...issues.map((issue) => [
        issue.id,
        issue.title,
        CATEGORY_META[issue.category].label,
        issue.severity,
        issue.status,
        issue.location.area,
        issue.location.ward,
        issue.estimate.cost,
        issue.estimate.hours,
        priorityScore(issue),
      ]),
    ])
  }

  if (isLoading) return <PageSkeleton />

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Performance & Trends · Civic Analytics"
        title="Analytics"
        description={`SLA compliance, resolution velocity, and unit economics across ${
          !selectedArea || selectedArea === 'All Areas' ? 'all city wards' : selectedArea
        }.`}
        actions={
          <>
            <SegmentedControl
              value={range}
              onChange={(val) => setRange(val)}
              options={RANGE_OPTIONS}
            />
            <Button variant="secondary" size="sm" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      <OverviewPresence motionKey={range}>
        <div className="space-y-8">
          <ScrollBlurReveal>
            <div className="grid grid-cols-2 divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] py-5 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="px-5 py-1 first:pl-0">
                <div className="text-xs text-[#78716C]">
                  Reported ({days}d)
                </div>
                <div className="stat-value mt-1.5 text-2xl">
                  {formatNumber(windowReported)}
                </div>
                <div className="mt-0.5 text-xs text-[#57534E]">
                  {formatNumber(windowResolved)} resolved in window
                </div>
              </div>
              <div className="px-5 py-1">
                <div className="text-xs text-[#78716C]">SLA Compliance</div>
                <div className="stat-value mt-1.5 text-2xl text-[#059669]">
                  {sla}%
                </div>
                <div className="mt-0.5 text-xs text-[#57534E]">
                  Closed within target window
                </div>
              </div>
              <div className="px-5 py-1">
                <div className="text-xs text-[#78716C]">Mean Resolution</div>
                <div className="stat-value mt-1.5 text-2xl text-[#0D9488]">
                  {avgRes.toFixed(1)}h
                </div>
                <div className="mt-0.5 text-xs text-[#57534E]">
                  Report to field closure
                </div>
              </div>
              <div className="px-5 py-1">
                <div className="text-xs text-[#78716C]">City Risk Index</div>
                <div className="stat-value mt-1.5 text-2xl">{risk}/100</div>
                <div className="mt-0.5 text-xs text-[#57534E]">
                  {severities.critical} critical · {statuses.assigned} assigned
                </div>
              </div>
            </div>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.04}>
            <div className="grid gap-8 lg:grid-cols-12">
              <Panel className="p-6 lg:col-span-8">
                <PanelHeader
                  title="Incoming vs Resolved Velocity"
                  description={`Trailing ${days}-day operational throughput`}
                />
                <div className="mt-4">
                  <ReportsTrendChart data={trend} height={260} />
                </div>
              </Panel>
              <Panel className="flex flex-col items-center p-6 lg:col-span-4">
                <PanelHeader
                  title="Category Distribution"
                  description="Share of all tracked signals"
                  className="w-full"
                />
                <div className="mt-5">
                  <CategoryDonut data={categories} />
                </div>
              </Panel>
            </div>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.08}>
            <div className="grid gap-8 lg:grid-cols-12">
              <Panel className="overflow-hidden p-0 lg:col-span-7">
                <div className="border-b border-[#EFEDE7] px-6 py-4">
                  <h2 className="heading-card">Sector SLA Performance</h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#EFEDE7] text-[11px] uppercase tracking-[0.12em] text-[#78716C]">
                        <th className="px-6 py-3">Area</th>
                        <th className="px-4 py-3 text-right">Signals</th>
                        <th className="px-4 py-3 text-right">Critical</th>
                        <th className="px-4 py-3 text-right">Res Rate</th>
                        <th className="px-6 py-3 text-right">Avg Priority</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEDE7]">
                      {wards.slice(0, 8).map((ward) => (
                        <tr key={ward.area} className="hover:bg-[#FAF9F6]">
                          <td className="px-6 py-3 font-medium text-[#141413]">
                            {ward.area}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#44403C]">
                            {ward.issues}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#E11D48]">
                            {ward.critical}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#059669]">
                            {ward.resolutionRate}%
                          </td>
                          <td className="px-6 py-3 text-right font-mono text-[#141413]">
                            {ward.avgPriority}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>

              <Panel className="overflow-hidden p-0 lg:col-span-5">
                <div className="border-b border-[#EFEDE7] px-6 py-4">
                  <h2 className="heading-card">Unit Economics by Category</h2>
                </div>
                <div className="divide-y divide-[#EFEDE7]">
                  {CATEGORY_ORDER.map((cat) => {
                    const catIssues = issues.filter((i) => i.category === cat)
                    const totalCost = catIssues.reduce(
                      (sum, i) => sum + i.estimate.cost,
                      0,
                    )
                    const avgCost = catIssues.length
                      ? totalCost / catIssues.length
                      : 0
                    return (
                      <div
                        key={cat}
                        className="flex items-center justify-between gap-3 px-6 py-3.5 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <CategoryIcon category={cat} size="sm" />
                          <div>
                            <div className="font-medium text-[#141413]">
                              {CATEGORY_META[cat].label}
                            </div>
                            <div className="text-[#78716C]">
                              {catIssues.length} signals · avg{' '}
                              {formatCurrency(avgCost)}
                            </div>
                          </div>
                        </div>
                        <span className="font-mono font-semibold text-[#141413]">
                          {formatCurrency(totalCost)}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </Panel>
            </div>
          </ScrollBlurReveal>
        </div>
      </OverviewPresence>
    </div>
  )
}
