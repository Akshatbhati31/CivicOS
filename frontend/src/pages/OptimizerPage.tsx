import { useMemo, useState } from 'react'
import { CheckCircle2, Download, Play, RotateCcw, Sparkles } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { OverviewPresence, ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { SeverityPill } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { IssueDrawer } from '@/components/issues/IssueDrawer'
import { useAuth } from '@/context/AuthContext'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META } from '@/data/constants'
import type { OptimizerConfig, OptimizerResult } from '@/data/types'
import { DEFAULT_OPTIMIZER_CONFIG, solveOptimizer } from '@/lib/optimizer'
import { solveOptimizerBackend } from '@/lib/api'
import {
  cn,
  downloadCsv,
  formatCurrency,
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
      hoursPerTeam: 28,
      weights: { safety: 45, severity: 40, population: 15 },
    },
  },
]

export function OptimizerPage() {
  const { issues, teams, updateIssue, notify } = useCivicData()
  const { backendReachable, user } = useAuth()

  const [config, setConfig] = useState<OptimizerConfig>(DEFAULT_OPTIMIZER_CONFIG)
  const [result, setResult] = useState<OptimizerResult>(() =>
    solveOptimizer(issues, DEFAULT_OPTIMIZER_CONFIG),
  )
  const [running, setRunning] = useState(false)
  const [applied, setApplied] = useState(false)
  const [tableTab, setTableTab] = useState<'allocated' | 'deferred'>('allocated')
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null)

  const issueById = useMemo(
    () => new Map(issues.map((issue) => [issue.id, issue])),
    [issues],
  )
  const teamById = useMemo(
    () => new Map(teams.map((team) => [team.id, team])),
    [teams],
  )

  const normalizedWeights = useMemo(
    () => normalizeWeights(config.weights),
    [config.weights],
  )

  const selectedIssue = useMemo(
    () => (selectedIssueId ? issueById.get(selectedIssueId) ?? null : null),
    [issueById, selectedIssueId],
  )

  const runSolver = () => {
    setRunning(true)
    setApplied(false)
    const snapshot: OptimizerConfig = {
      ...config,
      weights: normalizedWeights,
    }

    const commit = (next: OptimizerResult) => {
      setResult(next)
      setRunning(false)
    }

    const runLocal = () => {
      commit(solveOptimizer(issues, snapshot))
    }

    if (!backendReachable) {
      window.setTimeout(runLocal, 250)
      return
    }

    solveOptimizerBackend(issues, snapshot)
      .then(commit)
      .catch(() => {
        notify({
          title: 'Backend optimizer unavailable',
          description: 'Using deterministic local constraint solver.',
          tone: 'warning',
        })
        runLocal()
      })
  }

  const resetConfig = () => {
    setConfig(DEFAULT_OPTIMIZER_CONFIG)
    setApplied(false)
  }

  const applyPlan = async () => {
    if (applied) return
    let count = 0
    for (const allocation of result.selected) {
      const issue = issueById.get(allocation.issueId)
      const team = teamById.get(allocation.teamId)
      if (!issue || !team) continue
      const nextStatus =
        issue.status === 'Reported' || issue.status === 'Verified'
          ? 'Assigned'
          : issue.status
      const ok = await updateIssue(
        issue.id,
        { assignedTeamId: allocation.teamId, status: nextStatus },
        {
          author: user?.full_name ?? 'Resource Optimizer',
          message: `Dispatch plan applied: ${team.name}, window ${allocation.startHour}h–${allocation.endHour}h. Cost ${formatCurrency(allocation.cost)}.`,
          kind: 'assignment',
        },
      )
      if (ok) count += 1
    }
    setApplied(true)
    notify({
      title: 'Dispatch plan applied',
      description: `${count} work orders updated with optimised crew assignments.`,
      tone: 'success',
    })
  }

  const exportPlan = () => {
    downloadCsv('urbantiq-optimization-plan.csv', [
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
      ...result.deferred.map((item) => {
        const issue = issueById.get(item.issueId)
        return [
          'Deferred',
          item.issueId,
          issue?.title ?? '',
          issue?.location.area ?? '',
          issue ? CATEGORY_META[issue.category].label : '',
          issue?.severity ?? '',
          '',
          '',
          '',
          issue?.estimate.cost ?? '',
          item.score,
          item.detail,
        ]
      }),
    ])
  }

  const ganttTeams = useMemo(() => {
    const grouped = new Map<string, typeof result.selected>()
    for (const item of result.selected) {
      const list = grouped.get(item.teamId) ?? []
      list.push(item)
      grouped.set(item.teamId, list)
    }
    return Array.from(grouped.entries())
  }, [result.selected])

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Resource Management · Constraint Solver"
        title="Resources"
        description="Optimise crew allocation, shift hours, and municipal budget using OR-Tools CP-SAT or deterministic local scheduling."
        meta={
          <span className="font-mono text-xs text-[#78716C]">
            Engine: {result.optimizer} · {relativeTime(result.generatedAt)}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={exportPlan}>
              <Download className="h-3.5 w-3.5" />
              Export plan
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={applied || result.selected.length === 0}
              onClick={applyPlan}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {applied ? 'Plan applied' : 'Apply dispatch plan'}
            </Button>
          </>
        }
      />

      <ScrollBlurReveal>
        <div className="grid gap-8 xl:grid-cols-12">
          <Panel className="space-y-5 p-6 xl:col-span-4">
            <div className="flex items-center justify-between">
              <h2 className="heading-card">Constraints & Weights</h2>
              <Button variant="ghost" size="sm" onClick={resetConfig}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setConfig(preset.config)}
                  className="rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-1.5 text-xs font-medium text-[#44403C] transition-colors hover:border-[#0D9488]/40 hover:text-[#141413]"
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#57534E]">Budget ceiling</span>
                  <span className="font-mono font-medium text-[#141413]">
                    {formatCurrency(config.budget)}
                  </span>
                </div>
                <input
                  type="range"
                  min={1_000_000}
                  max={10_000_000}
                  step={250_000}
                  value={config.budget}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, budget: Number(e.target.value) }))
                  }
                  className="w-full accent-[#0D9488]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#57534E]">Active crews</span>
                  <span className="font-mono font-medium text-[#141413]">
                    {config.teams}
                  </span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={8}
                  step={1}
                  value={config.teams}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, teams: Number(e.target.value) }))
                  }
                  className="w-full accent-[#0D9488]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-[#57534E]">Shift hours / crew</span>
                  <span className="font-mono font-medium text-[#141413]">
                    {config.hoursPerTeam}h
                  </span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={48}
                  step={4}
                  value={config.hoursPerTeam}
                  onChange={(e) =>
                    setConfig((c) => ({
                      ...c,
                      hoursPerTeam: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-[#0D9488]"
                />
              </div>

              <div className="space-y-2 border-t border-[#EFEDE7] pt-4">
                <div className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#78716C]">
                  Objective Weights
                </div>
                {(
                  [
                    { key: 'safety', label: 'Safety exposure' },
                    { key: 'severity', label: 'Severity rank' },
                    { key: 'population', label: 'Population reach' },
                  ] as const
                ).map((item) => (
                  <div key={item.key}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-[#57534E]">{item.label}</span>
                      <span className="font-mono font-medium text-[#141413]">
                        {normalizedWeights[item.key]}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={5}
                      max={80}
                      step={5}
                      value={config.weights[item.key]}
                      onChange={(e) =>
                        setConfig((c) => ({
                          ...c,
                          weights: {
                            ...c.weights,
                            [item.key]: Number(e.target.value),
                          },
                        }))
                      }
                      className="w-full accent-[#0D9488]"
                    />
                  </div>
                ))}
              </div>
            </div>

            <Button
              variant="primary"
              className="w-full"
              disabled={running}
              onClick={runSolver}
            >
              <Play className="h-3.5 w-3.5" />
              {running ? 'Solving schedule…' : 'Run optimisation'}
            </Button>
          </Panel>

          <div className="space-y-6 xl:col-span-8">
            <div className="grid grid-cols-2 divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] py-4 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              <div className="px-4 py-1 first:pl-0">
                <div className="text-xs text-[#78716C]">Orders Scheduled</div>
                <div className="stat-value mt-1 text-2xl text-[#059669]">
                  {result.metrics.issuesAddressed}
                </div>
                <div className="mt-0.5 text-[11px] text-[#78716C]">
                  vs {result.currentMetrics.issuesAddressed} baseline
                </div>
              </div>
              <div className="px-4 py-1">
                <div className="text-xs text-[#78716C]">Budget Allocated</div>
                <div className="stat-value mt-1 text-2xl">
                  {formatCurrency(result.metrics.costUsed)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#78716C]">
                  of {formatCurrency(config.budget)}
                </div>
              </div>
              <div className="px-4 py-1">
                <div className="text-xs text-[#78716C]">
                  Residents Protected
                </div>
                <div className="stat-value mt-1 text-2xl text-[#0D9488]">
                  {formatNumber(result.metrics.peopleProtected)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#78716C]">
                  impact coverage
                </div>
              </div>
              <div className="px-4 py-1">
                <div className="text-xs text-[#78716C]">Impact Score</div>
                <div className="stat-value mt-1 text-2xl">
                  {formatNumber(result.metrics.impactScore)}
                </div>
                <div className="mt-0.5 text-[11px] text-[#78716C]">
                  vs {formatNumber(result.currentMetrics.impactScore)} baseline
                </div>
              </div>
            </div>

            <Panel className="p-6">
              <PanelHeader
                title="Crew Shift Timeline"
                description={`Horizon: 0h – ${config.hoursPerTeam}h`}
              />
              <div className="mt-4 space-y-3">
                {ganttTeams.map(([tid, allocations]) => {
                  const team = teamById.get(tid)
                  return (
                    <div key={tid} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#141413]">
                          {team?.name ?? tid}
                        </span>
                        <span className="font-mono text-[#78716C]">
                          {allocations.length} tasks
                        </span>
                      </div>
                      <div className="relative h-7 w-full overflow-hidden rounded-full border border-[#E6E4DD] bg-[#FAF9F6]">
                        {allocations.map((alloc) => {
                          const leftPct =
                            (alloc.startHour / config.hoursPerTeam) * 100
                          const widthPct = Math.max(
                            4,
                            ((alloc.endHour - alloc.startHour) /
                              config.hoursPerTeam) *
                              100,
                          )
                          return (
                            <button
                              key={alloc.issueId}
                              type="button"
                              onClick={() => setSelectedIssueId(alloc.issueId)}
                              title={`${alloc.issueId} (${alloc.startHour}h–${alloc.endHour}h)`}
                              style={{
                                left: `${leftPct}%`,
                                width: `${widthPct}%`,
                              }}
                              className="absolute bottom-1 top-1 truncate rounded-full bg-[#0D9488]/20 px-2 font-mono text-[10px] font-medium text-[#0F766E] ring-1 ring-[#0D9488]/40 hover:bg-[#0D9488]/30"
                            >
                              {alloc.issueId}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )
                })}
                {ganttTeams.length === 0 && (
                  <div className="py-6 text-center text-sm text-[#78716C]">
                    No work orders fit within the current constraints.
                  </div>
                )}
              </div>
            </Panel>

            <Panel className="overflow-hidden p-0">
              <div className="flex items-center justify-between border-b border-[#EFEDE7] px-5 py-3.5">
                <div className="flex gap-1 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] p-1">
                  <button
                    type="button"
                    onClick={() => setTableTab('allocated')}
                    className={cn(
                      'rounded-full px-3.5 py-1 text-xs font-medium transition-colors',
                      tableTab === 'allocated'
                        ? 'bg-[#141413] text-white'
                        : 'text-[#57534E] hover:text-[#141413]',
                    )}
                  >
                    Allocated ({result.selected.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setTableTab('deferred')}
                    className={cn(
                      'rounded-full px-3.5 py-1 text-xs font-medium transition-colors',
                      tableTab === 'deferred'
                        ? 'bg-[#141413] text-white'
                        : 'text-[#57534E] hover:text-[#141413]',
                    )}
                  >
                    Deferred ({result.deferred.length})
                  </button>
                </div>
              </div>

              <OverviewPresence motionKey={tableTab}>
                {tableTab === 'allocated' ? (
                  <div className="divide-y divide-[#EFEDE7]">
                    {result.selected.map((alloc) => {
                      const issue = issueById.get(alloc.issueId)
                      const team = teamById.get(alloc.teamId)
                      return (
                        <button
                          key={alloc.issueId}
                          type="button"
                          onClick={() => setSelectedIssueId(alloc.issueId)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#FAF9F6]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#141413]">
                              {issue?.title ?? alloc.issueId}
                            </div>
                            <div className="mt-0.5 text-[#78716C]">
                              <span className="font-mono">{alloc.issueId}</span>{' '}
                              · {team?.name ?? alloc.teamId} · {alloc.startHour}
                              h–{alloc.endHour}h
                            </div>
                          </div>
                          <div className="flex shrink-0 items-center gap-3">
                            {issue && <SeverityPill severity={issue.severity} />}
                            <span className="font-mono font-semibold text-[#141413]">
                              {formatCurrency(alloc.cost)}
                            </span>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEDE7]">
                    {result.deferred.map((item) => {
                      const issue = issueById.get(item.issueId)
                      return (
                        <button
                          key={item.issueId}
                          type="button"
                          onClick={() => setSelectedIssueId(item.issueId)}
                          className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left text-xs transition-colors hover:bg-[#FAF9F6]"
                        >
                          <div className="min-w-0">
                            <div className="truncate text-sm font-medium text-[#141413]">
                              {issue?.title ?? item.issueId}
                            </div>
                            <div className="mt-0.5 text-[#78716C]">
                              {item.reason} — {item.detail}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[#57534E]">
                            score {item.score}
                          </span>
                        </button>
                      )
                    })}
                    {result.deferred.length === 0 && (
                      <div className="py-8 text-center text-sm text-[#78716C]">
                        All eligible open work orders were scheduled.
                      </div>
                    )}
                  </div>
                )}
              </OverviewPresence>
            </Panel>

            {result.aiExplanation && (
              <div className="rounded-2xl border border-[#0D9488]/20 bg-[#0D9488]/[0.06] p-5">
                <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#0F766E]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Gemini Plan Rationale
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#292524]">
                  {result.aiExplanation.summary}
                </p>
              </div>
            )}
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
