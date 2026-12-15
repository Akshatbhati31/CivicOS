import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CornerDownLeft,
  RotateCcw,
  Send,
  Sparkles,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OverviewPresence, ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { SeverityPill } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { ScoreRing } from '@/components/ui/ScoreRing'
import { EmptyState } from '@/components/ui/States'
import { useCivicData } from '@/context/CivicDataContext'
import { AREAS, CATEGORY_META } from '@/data/constants'
import type { ChatMessage, CivicIssue, InsightCluster, MaintenanceTeam } from '@/data/types'
import {
  averageResolution,
  buildClusters,
  cityRiskIndex,
  resolutionSlaRate,
  wardPerformance,
} from '@/lib/intelligence'
import { buildCityTrend } from '@/lib/analytics'
import {
  cn,
  formatCurrency,
  formatNumber,
  priorityScore,
  relativeTime,
  uid,
} from '@/lib/utils'

const SUGGESTED_PROMPTS = [
  'What should we prioritize today?',
  'Where are drainage failures recurring?',
  'Which crews are at capacity?',
  'Summarize Bellandur.',
]

function craftAnswer(
  query: string,
  context: {
    issues: CivicIssue[]
    teams: MaintenanceTeam[]
    clusters: InsightCluster[]
  },
): string {
  const normalized = query.toLowerCase()
  const open = context.issues.filter((issue) => issue.status !== 'Resolved')
  const critical = open.filter((issue) => issue.severity === 'critical')
  const trend = buildCityTrend(context.issues, 30)
  const area = AREAS.find((entry) => normalized.includes(entry.name.toLowerCase()))

  if (area) {
    const areaIssues = context.issues.filter(
      (issue) => issue.location.area === area.name,
    )
    const areaOpen = areaIssues.filter((issue) => issue.status !== 'Resolved')
    const areaCritical = areaIssues.filter(
      (issue) => issue.severity === 'critical' && issue.status !== 'Resolved',
    )
    const areaClusters = context.clusters.filter(
      (cluster) => cluster.area === area.name,
    )
    const top = [...areaClusters].sort((a, b) => b.riskScore - a.riskScore)[0]
    const counts = Object.entries(CATEGORY_META)
      .map(([category, meta]) => ({
        label: meta.label,
        count: areaIssues.filter((issue) => issue.category === category).length,
      }))
      .sort((a, b) => b.count - a.count)
    return [
      `${area.name} (${area.ward}, ${area.zone} zone) holds ${areaIssues.length} signals; ${areaOpen.length} remain open and ${areaCritical.length} are critical.`,
      top
        ? `Highest-risk pattern: ${top.title.toLowerCase()} (risk ${top.riskScore}/100 across ${top.count} linked reports). ${top.recommendation}`
        : 'No recurring spatial cluster currently clears the detection threshold in this area.',
      `Category mix: ${counts
        .slice(0, 3)
        .map((item) => `${item.label} ${item.count}`)
        .join(' · ')}. Estimated affected residents: ${formatNumber(
        areaIssues.reduce((sum, issue) => sum + issue.impact.affectedPeople, 0),
      )}.`,
    ].join('\n\n')
  }

  if (
    normalized.includes('crew') ||
    normalized.includes('team') ||
    normalized.includes('capacity')
  ) {
    const busy = [...context.teams].sort((a, b) => b.utilization - a.utilization)
    const ready = context.teams.filter((team) => team.status === 'Available')
    return [
      `${ready.length} of ${context.teams.length} crews are Available. ${ready
        .slice(0, 3)
        .map((team) => `${team.name} (${team.utilization}% load)`)
        .join(', ')} can take new dispatches immediately.`,
      `Highest load: ${busy[0]?.name ?? 'N/A'} at ${busy[0]?.utilization ?? 0}% utilization.`,
      `Open demand is ${open.length} work orders totaling ${formatNumber(
        open.reduce((sum, issue) => sum + issue.estimate.hours, 0),
      )} crew-hours and ${formatCurrency(
        open.reduce((sum, issue) => sum + issue.estimate.cost, 0),
      )}.`,
    ].join('\n\n')
  }

  if (normalized.includes('drain') || normalized.includes('flood')) {
    const cluster = context.clusters.find((item) => item.category === 'drainage')
    const drainageOpen = open.filter((issue) => issue.category === 'drainage')
    return [
      `Drainage has ${drainageOpen.length} open signals. ${
        cluster
          ? `Strongest cluster in ${cluster.area}: ${cluster.count} linked reports, ${cluster.criticalCount} critical (${cluster.momentum >= 0 ? '+' : ''}${cluster.momentum}% WoW).`
          : 'No single drainage cluster clears the threshold.'
      }`,
      cluster
        ? cluster.recommendation
        : 'Maintain preventative desilting cadence and bundle nearby work orders.',
    ].join('\n\n')
  }

  if (
    normalized.includes('critical') ||
    normalized.includes('risk') ||
    normalized.includes('danger')
  ) {
    const top = [...critical].sort((a, b) => priorityScore(b) - priorityScore(a))
    return [
      `${critical.length} critical work orders are open. City Risk Index is ${cityRiskIndex(context.issues, trend)}/100.`,
      top.length
        ? `Top critical signals:\n${top
            .slice(0, 4)
            .map(
              (issue, idx) =>
                `${idx + 1}. ${issue.id} — ${issue.title} (${issue.location.area}, score ${priorityScore(issue)})`,
            )
            .join('\n')}`
        : 'No critical work orders remain open.',
    ].join('\n\n')
  }

  const topOpen = [...open]
    .sort((a, b) => priorityScore(b) - priorityScore(a))
    .slice(0, 4)
  const topCluster = [...context.clusters].sort(
    (a, b) => b.riskScore - a.riskScore,
  )[0]
  return [
    `Across ${open.length} open signals (${critical.length} critical), top immediate priorities are:\n${topOpen
      .map(
        (issue, idx) =>
          `${idx + 1}. ${issue.id} — ${issue.title} (${issue.location.area}, priority ${priorityScore(issue)})`,
      )
      .join('\n')}`,
    topCluster
      ? `Primary spatial hotspot: ${topCluster.title} in ${topCluster.area} (risk ${topCluster.riskScore}/100). ${topCluster.recommendation}`
      : 'No dominant hotspot cluster detected.',
  ].join('\n\n')
}

export function CityBrainPage() {
  const { issues, teams, selectedArea } = useCivicData()
  const [searchParams] = useSearchParams()
  const open = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved'),
    [issues],
  )
  const clusters = useMemo(() => buildClusters(open), [open])
  const wards = useMemo(() => wardPerformance(issues).slice(0, 6), [issues])
  const trend = useMemo(() => buildCityTrend(issues, 14), [issues])
  const risk = useMemo(() => cityRiskIndex(issues, trend), [issues, trend])
  const sla = useMemo(() => resolutionSlaRate(issues), [issues])
  const avgRes = useMemo(() => averageResolution(issues), [issues])

  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(
    searchParams.get('cluster'),
  )
  const activeCluster = useMemo(
    () =>
      clusters.find((c) => c.id === selectedClusterId) ?? clusters[0] ?? null,
    [clusters, selectedClusterId],
  )

  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: uid('msg'),
      role: 'assistant',
      content:
        'URBANTIQ Reasoning Engine ready. Ask about ward exposure, recurring drainage hotspots, crew capacity, or today’s top priorities.',
      createdAt: new Date().toISOString(),
    },
  ])
  const [draft, setDraft] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages])

  const sendPrompt = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed) return
    const userMsg: ChatMessage = {
      id: uid('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    const reply: ChatMessage = {
      id: uid('msg'),
      role: 'assistant',
      content: craftAnswer(trimmed, { issues, teams, clusters }),
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, userMsg, reply])
    setDraft('')
  }

  const linkedIssues = useMemo(() => {
    if (!activeCluster) return []
    const idSet = new Set(activeCluster.issueIds)
    return issues.filter((issue) => idSet.has(issue.id))
  }, [activeCluster, issues])

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="AI Intelligence · Pattern Synthesis"
        title="AI Insights"
        description={`Spatial clustering, ward exposure scoring, and operational reasoning across ${
          !selectedArea || selectedArea === 'All Areas' ? 'all city wards' : selectedArea
        }.`}
      />

      <ScrollBlurReveal>
        <div className="grid grid-cols-2 divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] py-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          <div className="px-4 py-2 first:pl-0">
            <div className="text-xs font-medium text-[#78716C]">
              Detected Patterns
            </div>
            <div className="stat-value mt-1 text-2xl text-[#0D9488]">
              {formatNumber(clusters.length)}
            </div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">
              City Risk Index
            </div>
            <div className="stat-value mt-1 text-2xl">{risk}/100</div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">
              SLA Compliance
            </div>
            <div className="stat-value mt-1 text-2xl text-[#059669]">
              {sla}%
            </div>
          </div>
          <div className="px-4 py-2">
            <div className="text-xs font-medium text-[#78716C]">
              Mean Resolution
            </div>
            <div className="stat-value mt-1 text-2xl">
              {avgRes.toFixed(1)}h
            </div>
          </div>
        </div>
      </ScrollBlurReveal>

      <ScrollBlurReveal delay={0.04}>
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            <Panel className="p-6">
              <PanelHeader
                title="Recurring Clusters"
                description="Correlated open signals"
              />
              {clusters.length === 0 ? (
                <div className="mt-4">
                  <EmptyState
                    title="No clusters detected"
                    description="Signal density is currently below the clustering threshold."
                  />
                </div>
              ) : (
                <div className="mt-4 divide-y divide-[#EFEDE7]">
                  {clusters.map((cluster) => {
                    const active = activeCluster?.id === cluster.id
                    return (
                      <button
                        key={cluster.id}
                        type="button"
                        onClick={() => setSelectedClusterId(cluster.id)}
                        className={cn(
                          'flex w-full items-start justify-between gap-3 py-3.5 text-left transition-colors',
                          active ? 'bg-[#0D9488]/[0.06]' : 'hover:bg-[#FAF9F6]',
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <CategoryIcon
                            category={cluster.category}
                            size="sm"
                            className="mt-0.5"
                          />
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#141413]">
                              {cluster.title}
                            </div>
                            <div className="mt-0.5 text-xs text-[#78716C]">
                              {cluster.area} · {cluster.count} signals ·{' '}
                              {cluster.criticalCount} critical
                            </div>
                          </div>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 rounded-full px-2.5 py-0.5 font-mono text-xs font-semibold',
                            cluster.riskScore >= 75
                              ? 'bg-[#E11D48]/10 text-[#BE123C]'
                              : 'bg-[#D97706]/10 text-[#B45309]',
                          )}
                        >
                          {cluster.riskScore}
                        </span>
                      </button>
                    )
                  })}
                </div>
              )}
            </Panel>

            <Panel className="p-6">
              <PanelHeader
                title="Area Exposure Ranking"
                description="Top sectors by burden"
              />
              <div className="mt-4 divide-y divide-[#EFEDE7]">
                {wards.map((ward) => (
                  <div
                    key={ward.area}
                    className="flex items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-[#141413]">
                        {ward.area}
                      </div>
                      <div className="text-[#78716C]">
                        {ward.critical} critical · {ward.resolutionRate}%
                        resolved
                      </div>
                    </div>
                    <span className="font-mono font-semibold text-[#141413]">
                      {ward.issues} total
                    </span>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="space-y-6 lg:col-span-7">
            {activeCluster && (
              <Panel className="p-6">
                <OverviewPresence motionKey={activeCluster.id}>
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <ScoreRing
                        value={activeCluster.riskScore}
                        color={
                          activeCluster.riskScore >= 75 ? '#E11D48' : '#D97706'
                        }
                        size={76}
                        label="RISK"
                      />
                      <div>
                        <div className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#0D9488]">
                          {activeCluster.kind} pattern · {activeCluster.area}
                        </div>
                        <h2 className="heading-section mt-1">
                          {activeCluster.title}
                        </h2>
                        <div className="mt-1 flex flex-wrap gap-3 text-xs text-[#57534E]">
                          <span>{activeCluster.count} linked signals</span>
                          <span>·</span>
                          <span>
                            {formatNumber(activeCluster.affectedPeople)}{' '}
                            residents exposed
                          </span>
                          <span>·</span>
                          <span>
                            {activeCluster.momentum >= 0 ? '+' : ''}
                            {activeCluster.momentum}% 7d momentum
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-[#292524]">
                    {activeCluster.summary}
                  </p>

                  <div className="mt-4 rounded-xl border border-[#0D9488]/20 bg-[#0D9488]/[0.06] p-4">
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#0F766E]">
                      Recommended Intervention
                    </div>
                    <p className="mt-1 text-sm text-[#141413]">
                      {activeCluster.recommendation}
                    </p>
                  </div>

                  {linkedIssues.length > 0 && (
                    <div className="mt-5">
                      <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#78716C]">
                        Correlated Work Orders
                      </div>
                      <div className="mt-2 divide-y divide-[#EFEDE7]">
                        {linkedIssues.slice(0, 4).map((issue) => (
                          <Link
                            key={issue.id}
                            to={`/dashboard/reports/${issue.id}`}
                            className="flex items-center justify-between gap-3 py-2.5 text-xs hover:text-[#0D9488]"
                          >
                            <div className="min-w-0">
                              <span className="font-mono text-[#78716C]">
                                {issue.id}
                              </span>{' '}
                              <span className="font-medium text-[#141413]">
                                {issue.title}
                              </span>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <SeverityPill severity={issue.severity} />
                              <ArrowRight className="h-3.5 w-3.5 text-[#78716C]" />
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                </OverviewPresence>
              </Panel>
            )}

            <Panel className="flex flex-col p-6">
              <div className="flex items-center justify-between border-b border-[#EFEDE7] pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-[#0D9488]" />
                  <h2 className="heading-card">Urban Reasoning Assistant</h2>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setMessages((prev) => prev.slice(0, 1))}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </Button>
              </div>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendPrompt(prompt)}
                    className="rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-1 text-xs text-[#44403C] transition-colors hover:border-[#0D9488]/40 hover:text-[#141413]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>

              <div
                ref={scrollRef}
                className="mt-4 max-h-[300px] space-y-3 overflow-y-auto pr-1"
              >
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      'rounded-2xl p-3.5 text-sm leading-relaxed',
                      msg.role === 'user'
                        ? 'ml-8 border border-[#0D9488]/25 bg-[#0D9488]/[0.07] text-[#141413]'
                        : 'mr-4 border border-[#E6E4DD] bg-[#FAF9F6] text-[#292524]',
                    )}
                  >
                    <div className="mb-1 flex items-center justify-between text-[11px] text-[#78716C]">
                      <span className="font-mono font-medium uppercase tracking-wider">
                        {msg.role === 'user' ? 'Operator' : 'URBANTIQ AI'}
                      </span>
                      <span>{relativeTime(msg.createdAt)}</span>
                    </div>
                    <div className="whitespace-pre-line">{msg.content}</div>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  sendPrompt(draft)
                }}
                className="mt-4 flex gap-2"
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Ask about priorities, drainage, crews, or any ward…"
                  className="h-10 flex-1 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413] placeholder:text-[#78716C] focus:border-[#0D9488] focus:outline-none"
                />
                <Button type="submit" variant="primary" disabled={!draft.trim()}>
                  <Send className="h-3.5 w-3.5" />
                  Ask
                  <CornerDownLeft className="h-3 w-3 opacity-60" />
                </Button>
              </form>
            </Panel>
          </div>
        </div>
      </ScrollBlurReveal>
    </div>
  )
}
