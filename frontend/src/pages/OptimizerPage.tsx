import { useMemo, useState } from 'react'
import {
  CheckCircle2,
  Clock3,
  Download,
  Gauge,
  ListChecks,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  SlidersHorizontal,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { DemoTag, SeverityPill, SignalBadge } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META } from '@/data/constants'
import type { OptimizerConfig, OptimizerResult } from '@/data/types'
import {
  DEFAULT_OPTIMIZER_CONFIG,
  availableTeams,
  solveOptimizer,
} from '@/lib/optimizer'
import { getApiUrl, solveOptimizerBackend } from '@/lib/api'
import {
  cn,
  downloadCsv,
  formatCurrency,
  formatCurrencyFull,
  formatNumber,
  normalizeWeights,
  relativeTime,
} from '@/lib/utils'

const PRESETS: Array<{ label: string; config: OptimizerConfig }> = [
  {
    label: 'Balanced',
    config: {
      budget: 5_000_000,
      teams: 6,
      hoursPerTeam: 32,
      weights: { safety: 40, severity: 35, population: 25 },
    },
  },
  {
    label: 'Safety first',
    config: {
      budget: 6_500_000,
      teams: 7,
      hoursPerTeam: 36,
      weights: { safety: 65, severity: 25, population: 10 },
    },
  },
  {
    label: 'Tight budget',
    config: {
      budget: 2_750_000,
      teams: 5,
      hoursPerTeam: 24,
      weights: { safety: 45, severity: 30, population: 25 },
    },
  },
  {
    label: 'Max capacity',
    config: {
      budget: 9_500_000,
      teams: 7,
      hoursPerTeam: 48,
      weights: { safety: 40, severity: 35, population: 25 },
    },
  },
]

const CREW_TYPES = ['Roadworks', 'Sanitation', 'Utilities', 'Electrical', 'General'] as const
const BACKEND_AVAILABLE = getApiUrl() !== null

export function OptimizerPage() {
  const { issues, teams: allTeams, updateIssue, notify } = useCivicData()
  const [config, setConfig] = useState<OptimizerConfig>(DEFAULT_OPTIMIZER_CONFIG)
  const [result, setResult] = useState<OptimizerResult>(() =>
    solveOptimizer(issues, DEFAULT_OPTIMIZER_CONFIG),
  )
  const [running, setRunning] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [applied, setApplied] = useState(false)
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)
  const [tab, setTab] = useState<'allocated' | 'deferred'>('allocated')

  const available = availableTeams(config.teams)
  const issueById = useMemo(() => new Map(issues.map((issue) => [issue.id, issue])), [issues])
  const teamById = useMemo(() => new Map(allTeams.map((team) => [team.id, team])), [allTeams])
  const selectedIssue = issues.find((issue) => issue.id === selectedIssueId) ?? null
  const weights = normalizeWeights(config.weights)
  const criticalCandidates = issues.filter(
    (issue) => issue.status !== 'Resolved' && issue.severity === 'critical',
  ).length
  const impactLift =
    result.currentMetrics.impactScore > 0
      ? Math.round(
          ((result.metrics.impactScore - result.currentMetrics.impactScore) /
            result.currentMetrics.impactScore) *
            100,
        )
      : 0

  const updateConfig = (patch: Partial<OptimizerConfig>) => {
    setConfig((current) => ({ ...current, ...patch }))
    setDirty(true)
    setApplied(false)
  }

  const updateWeight = (key: keyof OptimizerConfig['weights'], value: number) => {
    setConfig((current) => ({ ...current, weights: { ...current.weights, [key]: value } }))
    setDirty(true)
    setApplied(false)
  }

  const applyPreset = (preset: OptimizerConfig) => {
    setConfig({ ...preset, weights: { ...preset.weights } })
    setDirty(true)
    setApplied(false)
  }

  const commitResult = (next: OptimizerResult) => {
    setResult(next)
    setRunning(false)
    setDirty(false)
    setApplied(false)
    setTab('allocated')
    notify({
      title: 'Optimization complete',
      description: `${next.metrics.issuesAddressed} work orders selected with ${formatCurrency(next.metrics.costUsed)} of the ${formatCurrency(next.config.budget)} envelope. Source: ${next.optimizer === 'ortools-cp-sat' ? 'OR-Tools CP-SAT' : 'local demo solver'}.`,
      tone: 'success',
    })
  }

  const runOptimizer = () => {
    if (running) return
    setRunning(true)
    const snapshot = { ...config, weights: { ...config.weights } }
    const runLocal = () => {
      window.setTimeout(() => {
        commitResult(solveOptimizer(issues, snapshot))
      }, 720)
    }

    if (!BACKEND_AVAILABLE) {
      runLocal()
      return
    }

    solveOptimizerBackend(issues, snapshot)
      .then(commitResult)
      .catch(() => {
        notify({
          title: 'Backend optimizer unavailable',
          description:
            'Falling back to the local deterministic solver. Check VITE_API_URL and the FastAPI service.',
          tone: 'warning',
        })
        runLocal()
      })
  }

  const resetConfig = () => {
    setConfig(DEFAULT_OPTIMIZER_CONFIG)
    setDirty(true)
    setApplied(false)
  }

  const applyPlan = () => {
    if (applied) return
    let count = 0
    for (const allocation of result.selected) {
      const issue = issueById.get(allocation.issueId)
      const team = teamById.get(allocation.teamId)
      if (!issue || !team) continue
      const nextStatus =
        issue.status === 'Reported' || issue.status === 'Verified' ? 'Assigned' : issue.status
      updateIssue(
        issue.id,
        { assignedTeamId: allocation.teamId, status: nextStatus },
        {
          author: 'Resource Optimizer',
          message: `Dispatch plan applied: ${team.name}, schedule window ${allocation.startHour}h–${allocation.endHour}h. Estimated cost ${formatCurrency(allocation.cost)}.`,
          kind: 'assignment',
        },
      )
      count += 1
    }
    setApplied(true)
    notify({
      title: 'Dispatch plan applied',
      description: `${count} work orders now carry the optimised crew assignment in the local demo register.`,
      tone: 'success',
    })
  }

  const exportPlan = () => {
    downloadCsv('civicos-optimization-plan.csv', [
      [
        'Plan status',
        'Report ID',
        'Title',
        'Area',
        'Category',
        'Severity',
        'Assigned team',
        'Start hour',
        'End hour',
        'Estimated cost (INR)',
        'Weighted score',
        'Reason',
      ],
      ...result.selected.map((allocation) => {
        const issue = issueById.get(allocation.issueId)
        return [
          'Allocated',
          allocation.issueId,
          issue?.title ?? '',
          issue?.location.area ?? '',
          issue ? CATEGORY_META[issue.category].label : '',
          issue?.severity ?? '',
          teamById.get(allocation.teamId)?.name ?? allocation.teamId,
          allocation.startHour,
          allocation.endHour,
          allocation.cost,
          allocation.score,
          allocation.reason,
        ]
      }),
      ...result.deferred.map((deferred) => {
        const issue = issueById.get(deferred.issueId)
        return [
          'Deferred',
          deferred.issueId,
          issue?.title ?? '',
          issue?.location.area ?? '',
          issue ? CATEGORY_META[issue.category].label : '',
          issue?.severity ?? '',
          '',
          '',
          '',
          issue?.estimate.cost ?? '',
          deferred.score,
          `${deferred.reason}: ${deferred.detail}`,
        ]
      }),
    ])
  }

  const teamSchedules = useMemo(
    () =>
      result.config.teams > 0
        ? availableTeams(result.config.teams).map((team) => {
            const allocations = result.selected
              .filter((allocation) => allocation.teamId === team.id)
              .sort((a, b) => a.startHour - b.startHour)
            return {
              team,
              allocations,
              hours: allocations.reduce(
                (sum, allocation) => sum + (allocation.endHour - allocation.startHour),
                0,
              ),
              cost: allocations.reduce((sum, allocation) => sum + allocation.cost, 0),
            }
          })
        : [],
    [result],
  )

  const crewTypeUsage = useMemo(() => {
    const usage = new Map<string, number>()
    for (const allocation of result.selected) {
      const issue = issueById.get(allocation.issueId)
      if (!issue) continue
      usage.set(issue.estimate.crewType, (usage.get(issue.estimate.crewType) ?? 0) + issue.estimate.hours)
    }
    return usage
  }, [result.selected, issueById])

  const crewTypeCapacity = useMemo(() => {
    const capacity = new Map<string, number>()
    for (const team of available) {
      capacity.set(team.crewType, (capacity.get(team.crewType) ?? 0) + result.config.hoursPerTeam)
    }
    return capacity
  }, [available, result.config.hoursPerTeam])

  const constraints = [
    {
      label: 'Budget ceiling',
      detail: `${formatCurrency(result.metrics.costUsed)} used of ${formatCurrency(result.config.budget)} hard limit`,
      ok: result.metrics.costUsed <= result.config.budget,
    },
    {
      label: 'Total crew hours',
      detail: `${formatNumber(result.metrics.hoursUsed)}h of ${formatNumber(result.config.teams * result.config.hoursPerTeam)}h available`,
      ok: result.metrics.hoursUsed <= result.config.teams * result.config.hoursPerTeam,
    },
    {
      label: 'Crew-type capacity',
      detail: `${CREW_TYPES.filter((type) => (crewTypeUsage.get(type) ?? 0) > 0).length} trades deployed within per-type caps`,
      ok: CREW_TYPES.every(
        (type) => (crewTypeUsage.get(type) ?? 0) <= (crewTypeCapacity.get(type) ?? 0),
      ),
    },
    {
      label: 'One dispatch per order',
      detail: `${new Set(result.selected.map((allocation) => allocation.issueId)).size} unique work orders`,
      ok:
        new Set(result.selected.map((allocation) => allocation.issueId)).size ===
        result.selected.length,
    },
    {
      label: 'Shift availability',
      detail: `${result.config.teams} on-shift crews · off-shift roster excluded`,
      ok: result.config.teams > 0,
    },
  ]

  return (
    <div>
      <PageHeader
        eyebrow="Intelligence / Resource Optimizer"
        title="Resource Optimizer"
        description="A constraint-based dispatch solver. It selects and schedules work orders against a hard budget, crew-hour capacity and trade availability, then quantifies the trade-off."
        meta={<DemoTag className="ml-1" />}
        actions={
          <>
            <Button
              variant="secondary"
              leadingIcon={<Download className="h-3.5 w-3.5" />}
              onClick={exportPlan}
            >
              Export plan
            </Button>
            <Button
              variant="primary"
              leadingIcon={<Play className="h-3.5 w-3.5" />}
              loading={running}
              onClick={runOptimizer}
            >
              {running ? 'Solving constraints' : 'Run optimizer'}
            </Button>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-civic-amber/[0.14] bg-civic-amber/[0.035] px-3.5 py-2">
        <div className="flex items-start gap-2">
          <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-amber/75" />
          <p className="text-[9.5px] leading-relaxed text-slate-500">
            <span className="font-medium text-slate-400">
              {BACKEND_AVAILABLE ? 'Backend solver linked.' : 'Demo solver active.'}
            </span>{' '}
            {BACKEND_AVAILABLE
              ? 'Solving posts the current register to the FastAPI endpoint and returns an OR-Tools CP-SAT plan. If the API is unreachable, the local deterministic solver is used.'
              : 'This plan is computed locally by the deterministic constraint solver from current report estimates. Set VITE_API_URL to use the FastAPI OR-Tools CP-SAT plan.'}{' '}
            No LLM invents costs or allocations.
          </p>
        </div>
        <span className="shrink-0 rounded border border-white/[0.08] bg-black/20 px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-500">
          {result.optimizer}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-4">
          <Panel>
            <PanelHeader
              eyebrow="Solver inputs"
              title="Constraints & objective"
              action={
                <button
                  onClick={resetConfig}
                  className="flex items-center gap-1 text-[8.5px] text-slate-500 transition hover:text-slate-300"
                >
                  <RotateCcw className="h-2.5 w-2.5" /> Reset
                </button>
              }
            />
            <div className="p-4">
              <div className="mb-4">
                <div className="mb-2 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-600">
                  Presets
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      onClick={() => applyPreset(preset.config)}
                      className="focus-ring rounded-md border border-white/[0.07] bg-white/[0.02] px-2 py-1.5 text-left text-[9px] text-slate-400 transition hover:border-civic-cyan/25 hover:text-slate-200"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label htmlFor="budget" className="text-[9.5px] text-slate-400">
                      Hard budget ceiling
                    </label>
                    <span className="num text-[11px] text-civic-cyan">
                      {formatCurrencyFull(config.budget)}
                    </span>
                  </div>
                  <input
                    id="budget"
                    type="range"
                    min={1_000_000}
                    max={12_000_000}
                    step={250_000}
                    value={config.budget}
                    onChange={(event) => updateConfig({ budget: Number(event.target.value) })}
                    className="w-full"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[6.5px] text-slate-700">
                    <span>₹10L</span>
                    <span>₹1.2Cr</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="teams" className="text-[9.5px] text-slate-400">
                        Crews
                      </label>
                      <span className="num text-[11px] text-slate-300">{config.teams}</span>
                    </div>
                    <input
                      id="teams"
                      type="range"
                      min={3}
                      max={7}
                      step={1}
                      value={config.teams}
                      onChange={(event) => updateConfig({ teams: Number(event.target.value) })}
                      className="w-full"
                    />
                  </div>
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="hours" className="text-[9.5px] text-slate-400">
                        Hours / crew
                      </label>
                      <span className="num text-[11px] text-slate-300">{config.hoursPerTeam}h</span>
                    </div>
                    <input
                      id="hours"
                      type="range"
                      min={12}
                      max={48}
                      step={4}
                      value={config.hoursPerTeam}
                      onChange={(event) => updateConfig({ hoursPerTeam: Number(event.target.value) })}
                      className="w-full"
                    />
                  </div>
                </div>

                <div className="border-t border-white/[0.055] pt-2">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-[7px] uppercase tracking-[0.12em] text-slate-600">
                      Objective weights
                    </span>
                    <span className="font-mono text-[6.5px] text-slate-700">normalised</span>
                  </div>
                  {(
                    [
                      { key: 'safety', label: 'Public safety', color: '#FB7185' },
                      { key: 'severity', label: 'AI severity', color: '#FBBF24' },
                      { key: 'population', label: 'Population impact', color: '#38BDF8' },
                    ] as const
                  ).map((weight) => (
                    <div key={weight.key} className="mb-2.5 last:mb-0">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-[9px] text-slate-500">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: weight.color }}
                          />
                          {weight.label}
                        </span>
                        <span className="num text-[9px] text-slate-400">
                          {config.weights[weight.key]} → {Math.round(weights[weight.key] * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={config.weights[weight.key]}
                        onChange={(event) => updateWeight(weight.key, Number(event.target.value))}
                        className="w-full"
                        aria-label={`${weight.label} weight`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <Button
                variant="primary"
                className="mt-4 w-full"
                leadingIcon={<Play className="h-3.5 w-3.5" />}
                loading={running}
                onClick={runOptimizer}
              >
                {running ? 'Solving constraints…' : 'Solve dispatch plan'}
              </Button>
              {dirty && !running && (
                <p className="mt-2 text-center font-mono text-[7.5px] uppercase tracking-[0.09em] text-civic-amber/70">
                  Configuration changed · rerun to refresh results
                </p>
              )}
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="Feasibility ledger"
              title="Constraint checks"
              action={
                <span className="flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.1em] text-civic-green/70">
                  <ShieldCheck className="h-3 w-3" /> {constraints.filter((item) => item.ok).length}/{constraints.length}
                </span>
              }
            />
            <div className="divide-y divide-white/[0.045]">
              {constraints.map((constraint) => (
                <div key={constraint.label} className="flex items-start gap-2.5 px-3.5 py-2.5">
                  {constraint.ok ? (
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-green/70" />
                  ) : (
                    <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-rose/70" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[9.5px] font-medium text-slate-300">{constraint.label}</div>
                    <div className="mt-0.5 text-[8.5px] leading-relaxed text-slate-600">
                      {constraint.detail}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 divide-x divide-white/[0.055] border-t border-white/[0.055] bg-white/[0.012]">
              <div className="px-3.5 py-2.5">
                <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                  Search space
                </div>
                <div className="mt-1 font-mono text-[8px] leading-relaxed text-slate-400">
                  {result.diagnostics.searchSpace}
                </div>
              </div>
              <div className="px-3.5 py-2.5">
                <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                  Solve time
                </div>
                <div className="num mt-1 text-[13px] text-slate-300">{result.diagnostics.solveMs}ms</div>
                <div className="mt-0.5 font-mono text-[6.5px] text-slate-700">
                  {result.optimizer === 'ortools-cp-sat' ? 'OR-Tools CP-SAT' : 'local demo engine'}
                </div>
              </div>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:col-span-8">
          <Panel className="overflow-hidden">
            <PanelHeader
              eyebrow="Optimised dispatch plan"
              title={`${result.metrics.issuesAddressed} work orders selected`}
              description={`Generated ${relativeTime(result.generatedAt)}`}
              action={
                <>
                  <SignalBadge tone={result.optimizer === 'ortools-cp-sat' ? 'indigo' : 'cyan'}>
                    {result.optimizer === 'ortools-cp-sat' ? 'OR-Tools CP-SAT' : 'Demo CP engine'}
                  </SignalBadge>
                  <Button
                    size="sm"
                    variant="primary"
                    leadingIcon={<Wrench className="h-3 w-3" />}
                    disabled={applied || running}
                    onClick={applyPlan}
                  >
                    {applied ? 'Plan applied' : 'Apply plan'}
                  </Button>
                </>
              }
            />

            <div className="grid grid-cols-2 divide-x divide-y divide-white/[0.055] border-b border-white/[0.055] sm:grid-cols-4 sm:divide-y-0">
              {[
                {
                  label: 'Impact vs baseline',
                  value: `${impactLift >= 0 ? '+' : ''}${impactLift}%`,
                  note: 'weighted objective',
                  color: impactLift >= 0 ? '#34D399' : '#FB7185',
                },
                {
                  label: 'Critical covered',
                  value: `${result.metrics.criticalResolved}/${criticalCandidates}`,
                  note: `${Math.round(
                    (result.metrics.criticalResolved / Math.max(criticalCandidates, 1)) * 100,
                  )}% of active critical`,
                  color: '#FB7185',
                },
                {
                  label: 'Budget used',
                  value: formatCurrency(result.metrics.costUsed),
                  note: `${result.diagnostics.budgetUtilization}% of ${formatCurrency(result.config.budget)}`,
                  color: '#38BDF8',
                },
                {
                  label: 'Crew hours used',
                  value: `${formatNumber(result.metrics.hoursUsed)}h`,
                  note: `${result.diagnostics.laborUtilization}% of ${formatNumber(
                    result.config.teams * result.config.hoursPerTeam,
                  )}h`,
                  color: '#FBBF24',
                },
              ].map((metric) => (
                <div key={metric.label} className="px-3.5 py-3">
                  <div className="flex items-center gap-1.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                    <span className="h-1 w-1 rounded-full" style={{ backgroundColor: metric.color }} />
                    {metric.label}
                  </div>
                  <div className="num mt-1.5 text-[20px] leading-none text-slate-100">{metric.value}</div>
                  <div className="mt-1 text-[7.5px] text-slate-600">{metric.note}</div>
                </div>
              ))}
            </div>

            <div className="p-4">
              <div className="flex items-start gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-civic-cyan/15 bg-civic-cyan/[0.055]">
                  <Sparkles className="h-3.5 w-3.5 text-civic-cyan" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-medium text-slate-300">Solver explanation</span>
                    <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.04] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-amber/70">
                      Narrative from computed plan
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1.5">
                    {result.explanation.map((line) => (
                      <p key={line} className="text-[9.5px] leading-[1.7] text-slate-500">
                        {line}
                      </p>
                    ))}
                  </div>
                </div>
              </div>

              {result.aiExplanation && (
                <div className="mt-3 rounded-md border border-civic-indigo/15 bg-civic-indigo/[0.03] p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Sparkles className="h-3 w-3 text-civic-indigo" />
                    <span className="text-[10px] font-medium text-slate-300">Gemini explanation</span>
                    <span className="rounded border border-civic-indigo/15 bg-civic-indigo/[0.05] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-indigo/80">
                      Grounded in solver output
                    </span>
                    <span className="ml-auto font-mono text-[7px] text-slate-600">
                      {result.aiExplanation.model}
                    </span>
                  </div>
                  <p className="mt-2 text-[9.5px] leading-[1.7] text-slate-400">
                    {result.aiExplanation.summary}
                  </p>
                  <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <div className="font-mono text-[6.5px] uppercase tracking-[0.11em] text-slate-600">
                        Rationale
                      </div>
                      <ul className="mt-1 space-y-1">
                        {result.aiExplanation.rationale.map((line) => (
                          <li key={line} className="text-[8.5px] leading-relaxed text-slate-500">
                            · {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <div className="font-mono text-[6.5px] uppercase tracking-[0.11em] text-slate-600">
                        Trade-offs
                      </div>
                      <ul className="mt-1 space-y-1">
                        {result.aiExplanation.tradeoffs.map((line) => (
                          <li key={line} className="text-[8.5px] leading-relaxed text-slate-500">
                            · {line}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                  {result.aiExplanation.caveats.length > 0 && (
                    <p className="mt-2 border-t border-white/[0.05] pt-2 text-[8px] leading-relaxed text-slate-600">
                      {result.aiExplanation.caveats.join(' ')}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                <div className="rounded-md border border-white/[0.06] bg-white/[0.014] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                      Baseline allocation
                    </span>
                    <span className="font-mono text-[7px] text-slate-700">severity-first</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="num text-[19px] text-slate-400">
                      {result.currentMetrics.impactScore}
                    </span>
                    <span className="text-[8px] text-slate-600">weighted impact</span>
                  </div>
                  <div className="mt-1 text-[8px] text-slate-600">
                    {result.currentMetrics.issuesAddressed} orders ·{' '}
                    {formatCurrency(result.currentMetrics.costUsed)} ·{' '}
                    {formatNumber(result.currentMetrics.peopleProtected)} people protected
                  </div>
                </div>
                <div className="rounded-md border border-civic-green/15 bg-civic-green/[0.03] p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[7px] uppercase tracking-[0.11em] text-civic-green/60">
                      Optimised allocation
                    </span>
                    <span className="font-mono text-[7px] text-civic-green/60">constraint solver</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="num text-[19px] text-slate-100">{result.metrics.impactScore}</span>
                    <span className="text-[8px] text-slate-500">weighted impact</span>
                    <span className="ml-auto flex items-center gap-0.5 font-mono text-[8px] text-civic-green">
                      <Gauge className="h-2.5 w-2.5" /> {impactLift >= 0 ? '+' : ''}
                      {impactLift}%
                    </span>
                  </div>
                  <div className="mt-1 text-[8px] text-slate-600">
                    {result.metrics.issuesAddressed} orders · {formatCurrency(result.metrics.costUsed)} ·{' '}
                    {formatNumber(result.metrics.peopleProtected)} people protected
                  </div>
                </div>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="Crew schedule"
              title="Shift windows"
              description={`${result.config.teams} crews × ${result.config.hoursPerTeam}h envelope`}
              action={
                <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
                  Hour 0 → {result.config.hoursPerTeam}
                </span>
              }
            />
            <div className="space-y-2.5 p-3.5">
              {teamSchedules.map(({ team, allocations, hours, cost }) => (
                <div
                  key={team.id}
                  className="rounded-md border border-white/[0.055] bg-white/[0.014] px-2.5 py-2"
                >
                  <div className="mb-1.5 flex flex-wrap items-center gap-2">
                    <span
                      className="grid h-5 w-5 place-items-center rounded border text-[6.5px] font-mono"
                      style={{
                        color: team.color,
                        borderColor: `${team.color}30`,
                        backgroundColor: `${team.color}0D`,
                      }}
                    >
                      {team.crewType.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="text-[9.5px] font-medium text-slate-300">{team.name}</span>
                    <span className="font-mono text-[7px] text-slate-600">{team.shift}</span>
                    <span className="ml-auto flex items-center gap-2 font-mono text-[7px] text-slate-600">
                      <span>{allocations.length} orders</span>
                      <span className="h-2.5 w-px bg-white/[0.08]" />
                      <span className="text-slate-500">{hours}h</span>
                      <span className="hidden sm:inline">· {formatCurrency(cost)}</span>
                    </span>
                  </div>
                  <div className="relative h-7 overflow-hidden rounded bg-ink-950/60">
                    {[0, 1, 2, 3].map((line) => (
                      <span
                        key={line}
                        className="absolute top-0 h-full w-px bg-white/[0.045]"
                        style={{ left: `${(line * 100) / 4}%` }}
                      />
                    ))}
                    {allocations.map((allocation) => {
                      const width = ((allocation.endHour - allocation.startHour) / result.config.hoursPerTeam) * 100
                      const left = (allocation.startHour / result.config.hoursPerTeam) * 100
                      const linked = issueById.get(allocation.issueId)
                      return (
                        <button
                          key={allocation.issueId}
                          onClick={() => setSelectedIssueId(allocation.issueId)}
                          title={`${linked?.title ?? allocation.issueId} · ${allocation.startHour}h–${allocation.endHour}h`}
                          aria-label={`${linked?.title ?? allocation.issueId}, schedule window ${allocation.startHour} to ${allocation.endHour} hours`}
                          className="absolute top-1 flex h-5 items-center overflow-hidden rounded-[3px] border px-1 text-left transition hover:z-10 hover:brightness-125"
                          style={{
                            left: `${left}%`,
                            width: `calc(${width}% - 2px)`,
                            borderColor: `${team.color}55`,
                            backgroundColor: `${team.color}24`,
                          }}
                        >
                          <span className="truncate font-mono text-[6.5px] text-slate-200/85">
                            {width > 12 ? allocation.issueId : ''}
                          </span>
                        </button>
                      )
                    })}
                    {allocations.length === 0 && (
                      <span className="absolute inset-0 flex items-center justify-center font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                        No orders allocated to this crew
                      </span>
                    )}
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-between pt-1">
                <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                  Sequential within crew · parallel across crews
                </span>
                <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                  Click a bar to inspect the order
                </span>
              </div>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="panel-header">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setTab('allocated')}
                  className={cn(
                    'focus-ring flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[9.5px] font-medium transition',
                    tab === 'allocated'
                      ? 'bg-civic-cyan/[0.09] text-civic-cyan'
                      : 'text-slate-500 hover:text-slate-300',
                  )}
                >
                  <ListChecks className="h-3 w-3" /> Allocated
                  <span className="num text-[7.5px] opacity-70">{result.selected.length}</span>
                </button>
                <button
                  onClick={() => setTab('deferred')}
                  className={cn(
                    'focus-ring flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[9.5px] font-medium transition',
                    tab === 'deferred'
                      ? 'bg-civic-rose/[0.08] text-civic-rose'
                      : 'text-slate-500 hover:text-slate-300',
                  )}
                >
                  <XCircle className="h-3 w-3" /> Deferred
                  <span className="num text-[7.5px] opacity-70">{result.deferred.length}</span>
                </button>
              </div>
              <span className="hidden font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700 sm:inline">
                {result.config.teams} crews · {formatCurrency(result.config.budget)} ceiling
              </span>
            </div>

            {tab === 'allocated' ? (
              <div className="max-h-[460px] overflow-y-auto">
                <table className="w-full text-left">
                  <thead className="sticky top-0 z-10 bg-[#0b121d]">
                    <tr className="border-b border-white/[0.06]">
                      {['Work order', 'Crew', 'Window', 'Cost', 'Score', 'Rationale'].map((label) => (
                        <th
                          key={label}
                          className={cn(
                            'px-3 py-2 font-mono text-[6.5px] font-medium uppercase tracking-[0.12em] text-slate-600',
                            label === 'Rationale' && 'hidden lg:table-cell',
                            (label === 'Cost' || label === 'Score') && 'text-right',
                          )}
                        >
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.04]">
                    {result.selected.map((allocation) => {
                      const linked = issueById.get(allocation.issueId)
                      const team = teamById.get(allocation.teamId)
                      if (!linked) return null
                      return (
                        <tr
                          key={allocation.issueId}
                          onClick={() => setSelectedIssueId(allocation.issueId)}
                          className="cursor-pointer transition hover:bg-white/[0.025]"
                        >
                          <td className="max-w-[260px] px-3 py-2">
                            <div className="flex items-center gap-2">
                              <span className="w-4 shrink-0 font-mono text-[7px] text-slate-700">
                                {String(allocation.order).padStart(2, '0')}
                              </span>
                              <CategoryIcon category={linked.category} size="xs" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-[7px] uppercase tracking-[0.07em] text-civic-cyan/60">
                                    {linked.id}
                                  </span>
                                  <SeverityPill severity={linked.severity} showDot={false} />
                                </div>
                                <div className="mt-0.5 truncate text-[9px] text-slate-400">
                                  {linked.title}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2">
                            <div className="text-[8.5px] text-slate-400">{team?.name}</div>
                            <div className="mt-0.5 font-mono text-[6.5px] text-slate-700">
                              {team?.crewType}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 font-mono text-[7.5px] text-slate-500">
                            {allocation.startHour}h–{allocation.endHour}h
                          </td>
                          <td className="whitespace-nowrap px-3 py-2 text-right">
                            <span className="num text-[8.5px] text-slate-400">
                              {formatCurrency(allocation.cost)}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right">
                            <span className="num text-[9px] text-slate-300">{allocation.score}</span>
                          </td>
                          <td className="hidden max-w-[210px] px-3 py-2 lg:table-cell">
                            <span className="block truncate text-[7.5px] leading-relaxed text-slate-600">
                              {allocation.reason}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="max-h-[460px] divide-y divide-white/[0.04] overflow-y-auto">
                {result.deferred.map((deferred) => {
                  const linked = issueById.get(deferred.issueId)
                  if (!linked) return null
                  return (
                    <button
                      key={deferred.issueId}
                      onClick={() => setSelectedIssueId(deferred.issueId)}
                      className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition hover:bg-white/[0.025]"
                    >
                      <CategoryIcon category={linked.category} size="xs" />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5">
                          <span className="font-mono text-[7px] uppercase tracking-[0.07em] text-slate-600">
                            {linked.id}
                          </span>
                          <SeverityPill severity={linked.severity} showDot={false} />
                          <span className="ml-auto shrink-0 rounded border border-white/[0.07] bg-white/[0.02] px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.07em] text-slate-500">
                            {deferred.reason}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[9.5px] text-slate-400">
                          {linked.title}
                        </span>
                        <span className="mt-0.5 block text-[7.5px] text-slate-600">{deferred.detail}</span>
                      </span>
                      <span className="num shrink-0 text-[8.5px] text-slate-500">{deferred.score}</span>
                    </button>
                  )
                })}
                {result.deferred.length === 0 && (
                  <div className="px-4 py-10 text-center text-[10px] text-slate-600">
                    Every open work order fits inside this resource envelope.
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] bg-white/[0.012] px-3.5 py-2">
              <div className="flex items-center gap-3 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                <span className="flex items-center gap-1">
                  <Users className="h-2.5 w-2.5" /> {result.config.teams} crews
                </span>
                <span className="flex items-center gap-1">
                  <Clock3 className="h-2.5 w-2.5" /> {result.diagnostics.laborUtilization}% hours
                </span>
                <span className="flex items-center gap-1">
                  <Gauge className="h-2.5 w-2.5" /> objective {result.diagnostics.objectiveValue}
                </span>
              </div>
              <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                {applied ? 'Applied to local demo register' : 'Not yet applied'}
              </span>
            </div>
          </Panel>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] pt-3">
        <span className="flex items-center gap-1.5 text-[8px] text-slate-600">
          <SlidersHorizontal className="h-2.5 w-2.5" />
          Deterministic constraint solver · {formatCurrencyFull(result.metrics.costUsed)} allocated ·{' '}
          {result.metrics.peopleProtected.toLocaleString('en-IN')} people in impact radius
        </span>
        <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
          Demo estimates · not procurement commitments
        </span>
      </div>

      <IssueDrawer issue={selectedIssue} onClose={() => setSelectedIssueId(null)} />
    </div>
  )
}
