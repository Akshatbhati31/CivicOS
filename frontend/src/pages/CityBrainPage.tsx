import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  CornerDownLeft,
  Gauge,
  Lightbulb,
  Radio,
  RotateCcw,
  ScanSearch,
  Send,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { DemoTag, SeverityPill } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { MeterBar, ScoreRing } from '@/components/ui/ScoreRing'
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
    const areaIssues = context.issues.filter((issue) => issue.location.area === area.name)
    const areaOpen = areaIssues.filter((issue) => issue.status !== 'Resolved')
    const areaCritical = areaIssues.filter(
      (issue) => issue.severity === 'critical' && issue.status !== 'Resolved',
    )
    const areaClusters = context.clusters.filter((cluster) => cluster.area === area.name)
    const top = [...areaClusters].sort((a, b) => b.riskScore - a.riskScore)[0]
    const categoryCounts = Object.entries(CATEGORY_META)
      .map(([category, meta]) => ({
        label: meta.label,
        count: areaIssues.filter((issue) => issue.category === category).length,
      }))
      .sort((a, b) => b.count - a.count)
    return [
      `${area.name} (${area.ward}, ${area.zone} zone) holds ${areaIssues.length} reports in the demo register; ${areaOpen.length} remain open and ${areaCritical.length} are critical.`,
      top
        ? `The highest-risk pattern is ${top.title.toLowerCase()} with a risk score of ${top.riskScore}/100 across ${top.count} linked reports. ${top.recommendation}`
        : 'No recurring spatial cluster currently meets the detection threshold in this area.',
      `Category mix: ${categoryCounts
        .slice(0, 3)
        .map((item) => `${item.label} ${item.count}`)
        .join(' · ')}. Affected population across the area is approximately ${formatNumber(
        areaIssues.reduce((sum, issue) => sum + issue.impact.affectedPeople, 0),
      )}.`,
      'Reasoning basis: current local report register and spatial clustering. Demo mode — verify before dispatch.',
    ].join('\n\n')
  }

  if (normalized.includes('crew') || normalized.includes('team') || normalized.includes('capacity')) {
    const busy = [...context.teams].sort((a, b) => b.utilization - a.utilization)
    const ready = context.teams.filter((team) => team.status === 'Available')
    return [
      `${ready.length} of ${context.teams.length} teams are marked Available in the demo roster. ${context.teams
        .filter((team) => team.status === 'Available')
        .slice(0, 3)
        .map((team) => `${team.name} (${team.utilization}% utilised)`)
        .join(', ')} can take new work now.`,
      `Highest current load: ${busy[0].name} at ${busy[0].utilization}% utilisation, followed by ${busy[1].name} at ${busy[1].utilization}%. ${context.teams.filter((team) => team.status === 'Off shift').length} team is off shift, so its hours are excluded from the scheduler envelope.`,
      `Open demand is ${open.length} work orders representing ${formatNumber(
        open.reduce((sum, issue) => sum + issue.estimate.hours, 0),
      )} estimated crew-hours and ${formatCurrency(
        open.reduce((sum, issue) => sum + issue.estimate.cost, 0),
      )} in estimated repair cost.`,
      'Use the Resource Optimizer to test a hard budget ceiling and per-crew hour limits against this demand.',
    ].join('\n\n')
  }

  if (normalized.includes('drain') || normalized.includes('flood')) {
    const cluster = context.clusters.find((item) => item.category === 'drainage')
    const drainageOpen = open.filter((issue) => issue.category === 'drainage')
    return [
      `Drainage shows ${context.issues.filter((issue) => issue.category === 'drainage').length} reports overall with ${drainageOpen.length} still open. ${cluster ? `The strongest recurring pattern is in ${cluster.area}: ${cluster.count} linked signals, ${cluster.criticalCount} critical, ${cluster.momentum > 0 ? '+' : ''}${cluster.momentum}% week-over-week momentum.` : 'No single drainage cluster currently clears the detection threshold.'}`,
      cluster
        ? cluster.recommendation
        : 'Maintain inspection cadence and combine nearby drainage reports where the shared asset can be inferred from location.',
      `Drainage carries the highest average repair envelope per order (${formatCurrency(
        Math.round(
          context.issues
            .filter((issue) => issue.category === 'drainage')
            .reduce((sum, issue) => sum + issue.estimate.cost, 0) /
            Math.max(context.issues.filter((issue) => issue.category === 'drainage').length, 1),
        ),
      )} est.), so bundling spatially linked work is materially more efficient than single-order dispatch.`,
    ].join('\n\n')
  }

  if (normalized.includes('critical') || normalized.includes('risk') || normalized.includes('danger')) {
    const top = [...critical].sort((a, b) => priorityScore(b) - priorityScore(a))
    return [
      `${critical.length} critical work orders are open. The city risk index derived from severity, safety exposure and reporting momentum is ${cityRiskIndex(context.issues, trend)}/100.`,
      top.length
        ? `Top critical signals:\n${top
            .slice(0, 4)
            .map(
              (issue, index) =>
                `${index + 1}. ${issue.id} — ${issue.title} (${issue.location.area}, priority ${priorityScore(issue)})`,
            )
            .join('\n')}`
        : 'No critical work orders remain open in the current register.',
      `Safety exposure is concentrated in ${new Set(top.map((issue) => issue.location.area)).size} areas. Prioritising these orders protects approximately ${formatNumber(
        top.reduce((sum, issue) => sum + issue.impact.affectedPeople, 0),
      )} people in the estimated impact radius.`,
      'Recommendation: verify the top two reports, then run the optimizer with critical safety weighting increased.',
    ].join('\n\n')
  }

  if (
    normalized.includes('priorit') ||
    normalized.includes('today') ||
    normalized.includes('first') ||
    normalized.includes('do now') ||
    normalized.includes('start')
  ) {
    const top = [...open].sort((a, b) => priorityScore(b) - priorityScore(a)).slice(0, 4)
    const topCluster = context.clusters[0]
    return [
      `Start with verification of ${top[0]?.id ?? 'the highest-priority report'} in ${top[0]?.location.area ?? 'the city core'}. The current priority index is a weighted blend of safety risk (42%), AI severity score (36%) and affected population (22%).`,
      top
        .map(
          (issue, index) =>
            `${index + 1}. ${issue.id} · ${issue.title} — priority ${priorityScore(issue)}, ${issue.estimate.crewType}, est. ${issue.estimate.hours}h`,
        )
        .join('\n'),
      topCluster
        ? `Second-order action: the ${topCluster.area} pattern (${topCluster.count} linked ${CATEGORY_META[topCluster.category].label.toLowerCase()} signals) should be handled as one bundled intervention, not separate dispatches.`
        : 'No multi-report clusters currently exceed the detection threshold.',
      'This is deterministic demo reasoning over the current register, not a live model call.',
    ].join('\n\n')
  }

  if (
    normalized.includes('sla') ||
    normalized.includes('resolv') ||
    normalized.includes('performance') ||
    normalized.includes('response')
  ) {
    const resolved = context.issues.filter((issue) => issue.status === 'Resolved')
    return [
      `SLA compliance is ${resolutionSlaRate(context.issues)}% across ${resolved.length} closed demo work orders. Average resolution time is ${averageResolution(context.issues)} hours.`,
      `Resolution completion is ${Math.round(
        (resolved.length / Math.max(context.issues.length, 1)) * 100,
      )}% of the full register. The largest residual backlog sits in ${wardPerformance(open)[0]?.area ?? 'the metro core'} with ${wardPerformance(open)[0]?.issues ?? 0} open reports.`,
      `To lift SLA compliance, focus on critical drainage and road orders: they carry the longest repair windows and the highest repeat exposure in the current data.`,
      'Closing a work order here records a local demo audit event; no production service levels are claimed.',
    ].join('\n\n')
  }

  if (
    normalized.includes('budget') ||
    normalized.includes('cost') ||
    normalized.includes('optim') ||
    normalized.includes('schedule')
  ) {
    const openCost = open.reduce((sum, issue) => sum + issue.estimate.cost, 0)
    const openHours = open.reduce((sum, issue) => sum + issue.estimate.hours, 0)
    return [
      `The open portfolio carries ${formatCurrency(openCost)} in estimated repair cost and ${formatNumber(openHours)} crew-hours of work. The default optimizer envelope is ${formatCurrency(5_000_000)} across 6 crews.`,
      `Run the Resource Optimizer to solve a constrained selection with hard budget and crew-type capacity limits. The frontend demo solver uses deterministic restarts plus a local-improvement pass; when the FastAPI backend is configured it returns a CP-SAT plan labelled ortools-cp-sat.`,
      'The solver never invents savings: every selected order, deferred order and utilisation figure is computed from the current register estimates.',
    ].join('\n\n')
  }

  const categoryKeywords: Array<[string, keyof typeof CATEGORY_META]> = [
    ['road', 'road_damage'],
    ['pothole', 'road_damage'],
    ['garbage', 'waste_management'],
    ['waste', 'waste_management'],
    ['water', 'water_leakage'],
    ['leak', 'water_leakage'],
    ['light', 'streetlight_failure'],
    ['lamp', 'streetlight_failure'],
  ]
  const categoryHit = categoryKeywords.find(([keyword]) => normalized.includes(keyword))
  if (categoryHit) {
    const category = categoryHit[1]
    const categoryIssues = context.issues.filter((issue) => issue.category === category)
    const cluster = context.clusters.find((item) => item.category === category)
    return [
      `${CATEGORY_META[category].label}: ${categoryIssues.length} demo reports, ${categoryIssues.filter((issue) => issue.status !== 'Resolved').length} open, ${categoryIssues.filter((issue) => issue.severity === 'critical' && issue.status !== 'Resolved').length} critical.`,
      cluster
        ? `Top recurring cluster: ${cluster.area}, ${cluster.count} linked signals at ${cluster.confidence}% detection confidence. ${cluster.recommendation}`
        : 'No recurring cluster currently meets the detection threshold for this category.',
      `Average estimated repair: ${formatCurrency(
        Math.round(
          categoryIssues.reduce((sum, issue) => sum + issue.estimate.cost, 0) /
            Math.max(categoryIssues.length, 1),
        ),
      )} and ${Math.round(
        categoryIssues.reduce((sum, issue) => sum + issue.estimate.hours, 0) /
          Math.max(categoryIssues.length, 1),
      )} crew-hours.`,
    ].join('\n\n')
  }

  const topCluster = context.clusters[0]
  return [
    `Current operating picture: ${open.length} open reports, ${critical.length} critical, and ${context.clusters.length} recurring spatial patterns across 12 areas. City risk index is ${cityRiskIndex(context.issues, trend)}/100.`,
    topCluster
      ? `The strongest pattern is ${topCluster.title} — ${topCluster.count} linked reports, ${topCluster.confidence}% cluster confidence, risk ${topCluster.riskScore}/100. ${topCluster.recommendation}`
      : 'No recurring cluster currently clears the evidence threshold.',
    `Crew outlook: ${context.teams.filter((team) => team.status === 'Available').length} teams available now. Ask me about a specific area, category, critical risk, SLA performance, crew capacity, or the optimizer.`,
    'Demo reasoning only — outputs are computed from the deterministic sample register and are not live model inferences.',
  ].join('\n\n')
}

function createAssistantMessage(content: string): ChatMessage {
  return {
    id: uid('msg'),
    role: 'assistant',
    content,
    createdAt: new Date().toISOString(),
  }
}

export function CityBrainPage() {
  const { issues, teams, notify } = useCivicData()
  const [searchParams, setSearchParams] = useSearchParams()
  const clusters = useMemo(() => buildClusters(issues.filter((issue) => issue.status !== 'Resolved')), [issues])
  const areaParam = searchParams.get('area')
  const [selectedClusterId, setSelectedClusterId] = useState<string | null>(() => {
    const match = clusters.find((cluster) => cluster.area === areaParam)
    return match?.id ?? clusters[0]?.id ?? null
  })
  const [running, setRunning] = useState(false)
  const [lastScan, setLastScan] = useState(() => new Date())
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createAssistantMessage(
      'City Brain online. I can reason over the current demo register of civic signals — priorities, recurring patterns, crew capacity, SLA performance and specific areas. All answers are deterministic demo reasoning, not live model output.',
    ),
  ])
  const [draft, setDraft] = useState('')
  const [thinking, setThinking] = useState(false)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [messages, thinking])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const selectedCluster =
    clusters.find((cluster) => cluster.id === selectedClusterId) ?? clusters[0] ?? null
  const selectedLinked = selectedCluster
    ? issues.filter((issue) => selectedCluster.issueIds.includes(issue.id))
    : []
  const criticalOpen = issues.filter(
    (issue) => issue.status !== 'Resolved' && issue.severity === 'critical',
  )
  const trend = useMemo(() => buildCityTrend(issues, 30), [issues])
  const riskIndex = cityRiskIndex(issues, trend)
  const wards = useMemo(() => wardPerformance(issues), [issues])
  const clusteredSignals = clusters.reduce((sum, cluster) => sum + cluster.count, 0)
  const avgConfidence = clusters.length
    ? Math.round(clusters.reduce((sum, cluster) => sum + cluster.confidence, 0) / clusters.length)
    : 0

  const selectCluster = (cluster: InsightCluster) => {
    setSelectedClusterId(cluster.id)
    const next = new URLSearchParams(searchParams)
    next.set('area', cluster.area)
    setSearchParams(next, { replace: true })
  }

  const runScan = () => {
    setRunning(true)
    window.setTimeout(() => {
      setRunning(false)
      setLastScan(new Date())
      notify({
        title: 'Pattern scan complete',
        description: `${clusters.length} recurring patterns and ${criticalOpen.length} critical signals re-evaluated.`,
        tone: 'success',
      })
    }, 1100)
  }

  const ask = (question: string) => {
    const trimmed = question.trim()
    if (!trimmed || thinking) return
    const userMessage: ChatMessage = {
      id: uid('msg'),
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    }
    setMessages((current) => [...current, userMessage])
    setDraft('')
    setThinking(true)
    timerRef.current = window.setTimeout(() => {
      const answer = craftAnswer(trimmed, { issues, teams, clusters })
      setMessages((current) => [...current, createAssistantMessage(answer)])
      setThinking(false)
    }, 720)
  }

  const resetChat = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current)
    setThinking(false)
    setMessages([
      createAssistantMessage(
        'Conversation reset. City Brain is ready to reason over the current demo register. Ask about priorities, recurring patterns, crew readiness, or a named area.',
      ),
    ])
  }

  return (
    <div>
      <PageHeader
        eyebrow="Intelligence / City Brain"
        title="AI City Intelligence"
        description="Cross-signal pattern detection, evidence-bound risk synthesis and a deterministic reasoning assistant over the live report register."
        meta={<DemoTag className="ml-1" />}
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={resetChat}
            >
              Reset chat
            </Button>
            <Button
              variant="primary"
              leadingIcon={<ScanSearch className={cn('h-3.5 w-3.5', running && 'animate-pulse')} />}
              loading={running}
              onClick={runScan}
            >
              {running ? 'Scanning register' : 'Run pattern scan'}
            </Button>
          </>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        {[
          {
            label: 'Active patterns',
            value: String(clusters.length),
            note: 'Cross-report clusters detected',
            color: '#38BDF8',
            icon: BrainCircuit,
          },
          {
            label: 'Signals clustered',
            value: formatNumber(clusteredSignals),
            note: 'Reports linked to a pattern',
            color: '#818CF8',
            icon: Radio,
          },
          {
            label: 'Highest cluster risk',
            value: clusters[0] ? `${clusters[0].riskScore}` : '—',
            note: clusters[0] ? `${clusters[0].area} · ${CATEGORY_META[clusters[0].category].shortLabel}` : 'No clusters',
            color: '#FB7185',
            icon: ShieldAlert,
          },
          {
            label: 'City risk index',
            value: `${riskIndex}`,
            note: `Critical open · ${criticalOpen.length}`,
            color: '#FBBF24',
            icon: Gauge,
          },
        ].map((stat) => {
          const Icon = stat.icon
          return (
            <div key={stat.label} className="panel flex items-center gap-3 px-3.5 py-3">
              <span
                className="grid h-8 w-8 shrink-0 place-items-center rounded-md border"
                style={{
                  color: stat.color,
                  borderColor: `${stat.color}26`,
                  backgroundColor: `${stat.color}0D`,
                }}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0">
                <div className="num text-[20px] font-medium leading-none text-slate-100">{stat.value}</div>
                <div className="mt-1 truncate text-[8.5px] uppercase tracking-[0.1em] text-slate-500">
                  {stat.label}
                </div>
                <div className="mt-0.5 truncate text-[8px] text-slate-600">{stat.note}</div>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mb-4 grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="flex min-h-0 flex-col xl:col-span-4">
          <PanelHeader
            eyebrow="Pattern registry"
            title="Detected clusters"
            description={`${clusters.length} evidence-bound patterns`}
            action={
              <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-green/70">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-green/50" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-green" />
                </span>
                {avgConfidence}% avg
              </span>
            }
          />
          <div className="max-h-[452px] min-h-0 flex-1 divide-y divide-white/[0.045] overflow-y-auto">
            {clusters.map((cluster) => {
              const active = selectedCluster?.id === cluster.id
              return (
                <button
                  key={cluster.id}
                  onClick={() => selectCluster(cluster)}
                  className={cn(
                    'group flex w-full items-start gap-2.5 px-3.5 py-3 text-left transition',
                    active ? 'bg-civic-cyan/[0.04]' : 'hover:bg-white/[0.022]',
                  )}
                >
                  <span className="relative mt-1">
                    <span
                      className="block h-2 w-2 rounded-full"
                      style={{ backgroundColor: CATEGORY_META[cluster.category].color }}
                    />
                    {active && (
                      <span
                        className="absolute -inset-1 rounded-full border opacity-40"
                        style={{ borderColor: CATEGORY_META[cluster.category].color }}
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate text-[10.5px] font-medium text-slate-300 group-hover:text-slate-100">
                        {cluster.area}
                      </span>
                      <span className="rounded border border-white/[0.06] px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.08em] text-slate-600">
                        {cluster.kind}
                      </span>
                      <span className="ml-auto shrink-0 font-mono text-[8px] text-slate-500">
                        {cluster.riskScore}
                      </span>
                    </span>
                    <span className="mt-0.5 block truncate text-[9px] text-slate-500">
                      {CATEGORY_META[cluster.category].label} · {cluster.count} linked ·{' '}
                      {cluster.criticalCount} critical
                    </span>
                    <span className="mt-1.5 flex items-center gap-2">
                      <span className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                        <span
                          className="block h-full rounded-full"
                          style={{
                            width: `${cluster.riskScore}%`,
                            backgroundColor: CATEGORY_META[cluster.category].color,
                            opacity: 0.62,
                          }}
                        />
                      </span>
                      <span
                        className={cn(
                          'font-mono text-[7px]',
                          cluster.momentum > 0 ? 'text-civic-rose/75' : 'text-civic-green/70',
                        )}
                      >
                        {cluster.momentum > 0 ? '+' : ''}
                        {cluster.momentum}%
                      </span>
                    </span>
                  </span>
                  <ChevronRight
                    className={cn(
                      'mt-1 h-3 w-3 shrink-0 transition',
                      active ? 'text-civic-cyan/60' : 'text-slate-700 group-hover:text-slate-500',
                    )}
                  />
                </button>
              )
            })}
            {clusters.length === 0 && (
              <EmptyState
                icon={<ScanSearch className="h-4 w-4" />}
                title="No recurring clusters detected"
                description="The detector requires at least three same-category reports in one area. Current register does not meet the threshold."
              />
            )}
          </div>
          <div className="border-t border-white/[0.055] px-3.5 py-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                Last scan {relativeTime(lastScan.toISOString())}
              </span>
              <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                Deterministic engine
              </span>
            </div>
          </div>
        </Panel>

        <Panel className="overflow-hidden xl:col-span-8">
          {selectedCluster ? (
            <>
              <PanelHeader
                eyebrow="Pattern dossier · simulated synthesis"
                title={selectedCluster.area}
                description={`${selectedCluster.zone} zone · ${CATEGORY_META[selectedCluster.category].label}`}
                action={
                  <>
                    <span
                      className={cn(
                        'inline-flex h-[20px] items-center gap-1.5 rounded border px-1.5 font-mono text-[7.5px] uppercase tracking-[0.1em]',
                        selectedCluster.kind === 'escalating'
                          ? 'border-civic-rose/20 bg-civic-rose/[0.06] text-civic-rose/85'
                          : 'border-civic-cyan/18 bg-civic-cyan/[0.05] text-civic-cyan/80',
                      )}
                    >
                      <TrendingUp className="h-2.5 w-2.5" />
                      {selectedCluster.kind}
                    </span>
                    <span className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.09em] text-slate-500">
                      {selectedCluster.confidence}% confidence
                    </span>
                  </>
                }
              />
              <div className="p-4 sm:p-5">
                <div className="flex flex-col gap-5 md:flex-row md:items-start">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-[19px] font-medium leading-snug tracking-[-0.03em] text-slate-100">
                      {selectedCluster.title}
                    </h2>
                    <p className="mt-2 text-[11px] leading-[1.8] text-slate-400">{selectedCluster.summary}</p>
                    <div className="mt-3.5 grid grid-cols-3 gap-2">
                      {[
                        {
                          label: 'Linked reports',
                          value: String(selectedCluster.count),
                          color: '#38BDF8',
                        },
                        {
                          label: 'Critical',
                          value: String(selectedCluster.criticalCount),
                          color: '#FB7185',
                        },
                        {
                          label: 'People exposed',
                          value: formatNumber(selectedCluster.affectedPeople),
                          color: '#818CF8',
                        },
                      ].map((item) => (
                        <div
                          key={item.label}
                          className="rounded-md border border-white/[0.06] bg-white/[0.018] px-2.5 py-2"
                        >
                          <div className="flex items-center gap-1.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                            <span className="h-1 w-1 rounded-full" style={{ backgroundColor: item.color }} />
                            {item.label}
                          </div>
                          <div className="num mt-1 text-[13px] text-slate-300">{item.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3 md:w-[178px] md:flex-col md:items-start">
                    <ScoreRing
                      value={selectedCluster.riskScore}
                      size={78}
                      strokeWidth={5}
                      color="#FB7185"
                      label="Risk index"
                    />
                    <div className="w-full space-y-1.5">
                      <div className="flex items-center justify-between text-[8.5px]">
                        <span className="text-slate-600">Momentum vs prior week</span>
                        <span
                          className={cn(
                            'font-mono',
                            selectedCluster.momentum > 0 ? 'text-civic-rose/80' : 'text-civic-green/75',
                          )}
                        >
                          {selectedCluster.momentum > 0 ? '+' : ''}
                          {selectedCluster.momentum}%
                        </span>
                      </div>
                      <MeterBar value={selectedCluster.riskScore} color="#FB7185" />
                      <div className="flex items-center justify-between text-[8.5px]">
                        <span className="text-slate-600">Detection confidence</span>
                        <span className="num text-slate-400">{selectedCluster.confidence}%</span>
                      </div>
                      <MeterBar value={selectedCluster.confidence} color="#38BDF8" />
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-md border border-civic-cyan/[0.12] bg-civic-cyan/[0.022] px-3.5 py-3">
                  <div className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.11em] text-civic-cyan/65">
                    <Sparkles className="h-2.5 w-2.5" />
                    Recommended intervention
                  </div>
                  <p className="mt-1.5 text-[10px] leading-relaxed text-slate-400">
                    {selectedCluster.recommendation}
                  </p>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-600">
                      Evidence bundle
                    </span>
                    <span className="font-mono text-[7px] text-slate-700">
                      {selectedCluster.issueIds.length} records
                    </span>
                  </div>
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {selectedCluster.evidence.map((item) => (
                      <div
                        key={item}
                        className="flex items-start gap-1.5 rounded border border-white/[0.05] bg-white/[0.014] px-2 py-1.5 text-[8.5px] leading-relaxed text-slate-500"
                      >
                        <CheckCircle2 className="mt-0.5 h-2.5 w-2.5 shrink-0 text-civic-green/60" />
                        {item}
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 border-t border-white/[0.055] pt-3">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-600">
                      Linked work orders
                    </span>
                    <Link
                      to={`/dashboard/reports?q=${encodeURIComponent(selectedCluster.area)}`}
                      className="text-[8.5px] text-civic-cyan/70 hover:text-civic-cyan"
                    >
                      View all in register
                    </Link>
                  </div>
                  <div className="divide-y divide-white/[0.045] overflow-hidden rounded-md border border-white/[0.06]">
                    {selectedLinked.slice(0, 4).map((issue) => (
                      <Link
                        key={issue.id}
                        to={`/dashboard/reports/${issue.id}`}
                        className="group flex items-center gap-2.5 bg-white/[0.012] px-3 py-2 transition hover:bg-white/[0.03]"
                      >
                        <CategoryIcon category={issue.category} size="xs" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5">
                            <span className="font-mono text-[7px] uppercase tracking-[0.08em] text-slate-600">
                              {issue.id}
                            </span>
                            <SeverityPill severity={issue.severity} showDot={false} />
                          </span>
                          <span className="mt-0.5 block truncate text-[9.5px] text-slate-400 group-hover:text-slate-200">
                            {issue.title}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[7px] text-slate-600">
                          P{priorityScore(issue)}
                        </span>
                        <ArrowRight className="h-2.5 w-2.5 shrink-0 text-slate-700 group-hover:text-slate-400" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] bg-white/[0.012] px-4 py-2">
                <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-amber/50">
                  <ShieldAlert className="h-2.5 w-2.5" /> Simulated synthesis · verify before action
                </span>
                <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                  Pattern engine v1 · no live model call
                </span>
              </div>
            </>
          ) : (
            <EmptyState
              icon={<BrainCircuit className="h-4 w-4" />}
              title="No pattern selected"
              description="Run a pattern scan or restore the demo dataset to generate evidence-bound insights."
            />
          )}
        </Panel>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <Panel className="flex flex-col overflow-hidden xl:col-span-7">
          <PanelHeader
            eyebrow="Reasoning interface · demo"
            title="Ask the City Brain"
            description="Deterministic answers over current data"
            action={
              <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-cyan/70">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-cyan/50" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-cyan" />
                </span>
                Ready
              </span>
            }
          />
          <div className="min-h-[248px] flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn('flex', message.role === 'user' ? 'justify-end' : 'justify-start')}
              >
                <div
                  className={cn(
                    'max-w-[88%] rounded-lg border px-3 py-2.5',
                    message.role === 'user'
                      ? 'border-civic-cyan/20 bg-civic-cyan/[0.07]'
                      : 'border-white/[0.07] bg-white/[0.022]',
                  )}
                >
                  <div className="mb-1.5 flex items-center gap-1.5">
                    <span
                      className={cn(
                        'font-mono text-[7px] uppercase tracking-[0.12em]',
                        message.role === 'user' ? 'text-civic-cyan/75' : 'text-slate-500',
                      )}
                    >
                      {message.role === 'user' ? 'Operator' : 'City Brain'}
                    </span>
                    {message.role === 'assistant' && (
                      <Sparkles className="h-2.5 w-2.5 text-civic-cyan/50" />
                    )}
                    <span className="ml-auto font-mono text-[6.5px] text-slate-700">
                      {relativeTime(message.createdAt)}
                    </span>
                  </div>
                  <p className="whitespace-pre-line text-[10.5px] leading-[1.75] text-slate-400">
                    {message.content}
                  </p>
                </div>
              </div>
            ))}
            {thinking && (
              <div className="flex justify-start">
                <div className="rounded-lg border border-white/[0.07] bg-white/[0.022] px-3 py-2.5">
                  <div className="flex items-center gap-2 font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-500">
                    <span className="flex gap-1">
                      <span className="h-1 w-1 animate-bounce rounded-full bg-civic-cyan [animation-delay:-0.2s]" />
                      <span className="h-1 w-1 animate-bounce rounded-full bg-civic-cyan [animation-delay:-0.1s]" />
                      <span className="h-1 w-1 animate-bounce rounded-full bg-civic-cyan" />
                    </span>
                    Reasoning over current register
                  </div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          <div className="border-t border-white/[0.055] p-3">
            <div className="mb-2 flex flex-wrap gap-1.5">
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => ask(prompt)}
                  disabled={thinking}
                  className="focus-ring rounded border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[8.5px] text-slate-500 transition hover:border-civic-cyan/20 hover:text-slate-300 disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>
            <form
              onSubmit={(event) => {
                event.preventDefault()
                ask(draft)
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Lightbulb className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
                <input
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Ask about priorities, patterns, crews or an area…"
                  className="civic-input h-9 py-0 pl-8 text-[11px]"
                  aria-label="Ask City Brain"
                />
              </div>
              <Button
                type="submit"
                variant="primary"
                size="icon"
                aria-label="Send question"
                disabled={!draft.trim() || thinking}
                className="h-9 w-9 shrink-0"
              >
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-700">
                Demo reasoning · {issues.length} records in context
              </span>
              <span className="flex items-center gap-1 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-700">
                Enter <CornerDownLeft className="h-2 w-2" /> to send
              </span>
            </div>
          </div>
        </Panel>

        <div className="space-y-4 xl:col-span-5">
          <Panel>
            <PanelHeader
              eyebrow="Predictive risk layer"
              title="Area exposure ranking"
              description="Current register"
            />
            <div className="divide-y divide-white/[0.045]">
              {wards.slice(0, 6).map((ward, index) => {
                const cluster = clusters.find((item) => item.area === ward.area)
                return (
                  <button
                    key={ward.area}
                    onClick={() => {
                      if (cluster) selectCluster(cluster)
                    }}
                    className={cn(
                      'group flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition',
                      cluster ? 'hover:bg-white/[0.022]' : 'cursor-default',
                    )}
                  >
                    <span className="w-3 shrink-0 font-mono text-[8px] text-slate-700">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[10px] text-slate-300">{ward.area}</span>
                        <span className="shrink-0 font-mono text-[8px] text-slate-500">
                          risk {ward.avgPriority}
                        </span>
                      </span>
                      <span className="mt-1 flex items-center gap-2">
                        <span className="h-[2px] flex-1 overflow-hidden rounded-full bg-white/[0.055]">
                          <span
                            className="block h-full rounded-full"
                            style={{
                              width: `${ward.avgPriority}%`,
                              backgroundColor:
                                ward.avgPriority > 60
                                  ? '#FB7185'
                                  : ward.avgPriority > 45
                                    ? '#FBBF24'
                                    : '#38BDF8',
                              opacity: 0.6,
                            }}
                          />
                        </span>
                        <span className="font-mono text-[7px] text-slate-600">
                          {ward.issues} reports · {ward.critical} critical
                        </span>
                      </span>
                    </span>
                    {cluster ? (
                      <ChevronRight className="h-3 w-3 shrink-0 text-slate-700 group-hover:text-slate-500" />
                    ) : (
                      <span className="h-3 w-3 shrink-0" />
                    )}
                  </button>
                )
              })}
            </div>
            <div className="border-t border-white/[0.055] px-3.5 py-2.5">
              <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                Ranking = mean priority score within area
              </span>
            </div>
          </Panel>

          <Panel>
            <PanelHeader eyebrow="Model context" title="Reasoning boundary" />
            <div className="p-3.5">
              <div className="rounded-md border border-civic-amber/12 bg-civic-amber/[0.03] px-3 py-2.5">
                <div className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.11em] text-civic-amber/70">
                  <ShieldAlert className="h-2.5 w-2.5" /> Simulation boundary
                </div>
                <p className="mt-1.5 text-[9px] leading-relaxed text-slate-500">
                  This page does not call Gemini in demo mode. Pattern detection and answers are
                  deterministic functions of the local sample dataset. When the backend is
                  configured, structured Gemini explanations are returned with the same evidence
                  ledger and source labels.
                </p>
              </div>
              <div className="mt-2.5 space-y-1.5 rounded-md border border-white/[0.06] bg-white/[0.014] p-2.5">
                {[
                  ['Records in context', formatNumber(issues.length)],
                  ['Open work orders', formatNumber(issues.length - issues.filter((issue) => issue.status === 'Resolved').length)],
                  ['Spatial clusters', String(clusters.length)],
                  ['Avg cluster confidence', `${avgConfidence}%`],
                  ['Crew roster', `${teams.length} teams`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between text-[8.5px]">
                    <span className="text-slate-600">{label}</span>
                    <span className="num text-slate-400">{value}</span>
                  </div>
                ))}
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  )
}
