import { TEAMS } from '@/data/constants'
import type {
  Allocation,
  CivicIssue,
  CrewType,
  DeferredIssue,
  MaintenanceTeam,
  OptimizerConfig,
  OptimizerMetrics,
  OptimizerResult,
} from '@/data/types'
import { buildOptimizerNarrative } from './intelligence'
import { clamp, normalizeWeights, priorityScore } from './utils'

export const DEFAULT_OPTIMIZER_CONFIG: OptimizerConfig = {
  budget: 5_000_000,
  teams: 6,
  hoursPerTeam: 32,
  weights: {
    safety: 40,
    severity: 35,
    population: 25,
  },
}

const CREW_TYPES: CrewType[] = ['Roadworks', 'Sanitation', 'Utilities', 'Electrical', 'General']

export function availableTeams(count: number): MaintenanceTeam[] {
  const preferredOrder = [
    'TEAM-RW-01',
    'TEAM-RW-02',
    'TEAM-SN-01',
    'TEAM-UT-01',
    'TEAM-EL-01',
    'TEAM-GN-01',
    'TEAM-UT-02',
  ]
  return TEAMS.filter(
    (team) => team.status !== 'Off shift' && preferredOrder.includes(team.id),
  )
    .sort((a, b) => preferredOrder.indexOf(a.id) - preferredOrder.indexOf(b.id))
    .slice(0, clamp(count, 1, preferredOrder.length))
}

function weightedScore(issue: CivicIssue, config: OptimizerConfig, maxPopulation: number): number {
  const weights = normalizeWeights(config.weights)
  const populationRatio = clamp(issue.impact.affectedPeople / Math.max(maxPopulation, 1), 0, 1)
  const populationSignal = Math.sqrt(populationRatio)
  return (
    (weights.safety * (issue.impact.safetyRisk / 100) +
      weights.severity * (issue.ai.severityScore / 100) +
      weights.population * populationSignal) *
    100
  )
}

interface SelectionState {
  budgetRemaining: number
  crewRemaining: Record<CrewType, number>
  selected: CivicIssue[]
}

function emptyState(config: OptimizerConfig, teams: MaintenanceTeam[]): SelectionState {
  const crewRemaining = Object.fromEntries(CREW_TYPES.map((type) => [type, 0])) as Record<
    CrewType,
    number
  >
  for (const team of teams) {
    crewRemaining[team.crewType] += config.hoursPerTeam
  }
  return {
    budgetRemaining: config.budget,
    crewRemaining,
    selected: [],
  }
}

function canFit(issue: CivicIssue, state: SelectionState): boolean {
  return (
    issue.estimate.cost <= state.budgetRemaining &&
    issue.estimate.hours <= state.crewRemaining[issue.estimate.crewType]
  )
}

function include(issue: CivicIssue, state: SelectionState) {
  state.budgetRemaining -= issue.estimate.cost
  state.crewRemaining[issue.estimate.crewType] -= issue.estimate.hours
  state.selected.push(issue)
}

function runGreedy(
  candidates: CivicIssue[],
  config: OptimizerConfig,
  teams: MaintenanceTeam[],
  scoreOf: (issue: CivicIssue) => number,
  efficiencyOrder: boolean,
): CivicIssue[] {
  const state = emptyState(config, teams)
  const poolHours = teams.length * config.hoursPerTeam
  const ordered = [...candidates].sort((a, b) => {
    if (!efficiencyOrder) {
      return scoreOf(b) - scoreOf(a) || priorityScore(b) - priorityScore(a)
    }
    const aLoad =
      a.estimate.cost / Math.max(config.budget, 1) + a.estimate.hours / Math.max(poolHours, 1)
    const bLoad =
      b.estimate.cost / Math.max(config.budget, 1) + b.estimate.hours / Math.max(poolHours, 1)
    return scoreOf(b) / Math.max(bLoad, 0.01) - scoreOf(a) / Math.max(aLoad, 0.01)
  })
  for (const issue of ordered) {
    if (canFit(issue, state)) include(issue, state)
  }
  return state.selected
}

function metricsFor(
  selected: CivicIssue[],
  scoreOf: (issue: CivicIssue) => number,
): OptimizerMetrics {
  return {
    costUsed: selected.reduce((sum, issue) => sum + issue.estimate.cost, 0),
    hoursUsed: selected.reduce((sum, issue) => sum + issue.estimate.hours, 0),
    issuesAddressed: selected.length,
    criticalResolved: selected.filter((issue) => issue.severity === 'critical').length,
    highResolved: selected.filter((issue) => issue.severity === 'high').length,
    impactScore: Math.round(selected.reduce((sum, issue) => sum + scoreOf(issue), 0)),
    peopleProtected: selected.reduce((sum, issue) => sum + issue.impact.affectedPeople, 0),
    avgPriority: selected.length
      ? Math.round(selected.reduce((sum, issue) => sum + priorityScore(issue), 0) / selected.length)
      : 0,
  }
}

function seededRandom(seed: number) {
  let value = seed
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296
    return value / 4294967296
  }
}

export function solveOptimizer(
  issues: CivicIssue[],
  config: OptimizerConfig,
  options: { source?: OptimizerResult['optimizer'] } = {},
): OptimizerResult {
  const startedAt = performance.now()
  const candidates = issues.filter((issue) => issue.status !== 'Resolved')
  const teams = availableTeams(config.teams)
  const maxPopulation = Math.max(...candidates.map((issue) => issue.impact.affectedPeople), 1)
  const scoreOf = (issue: CivicIssue) => weightedScore(issue, config, maxPopulation)
  const baseScores = new Map(candidates.map((issue) => [issue.id, scoreOf(issue)]))

  const currentSelection = runGreedy(
    candidates,
    config,
    teams,
    (issue) => issue.ai.severityScore * 1.35 + priorityScore(issue) * 0.2,
    false,
  )

  const random = seededRandom(
    Math.floor(config.budget / 1000) +
      config.teams * 193 +
      config.hoursPerTeam * 17 +
      config.weights.safety * 11 +
      config.weights.severity * 7 +
      config.weights.population * 3,
  )

  let bestSelection: CivicIssue[] = []
  let bestValue = -1
  const intensityCandidates = candidates.map((issue) => ({
    issue,
    score: baseScores.get(issue.id) ?? 0,
  }))

  for (let trial = 0; trial < 500; trial += 1) {
    const state = emptyState(config, teams)
    const poolHours = teams.length * config.hoursPerTeam
    const ordered = [...intensityCandidates]
      .map(({ issue, score }) => {
        const efficiency =
          score /
          Math.max(
            issue.estimate.cost / Math.max(config.budget, 1) +
              issue.estimate.hours / Math.max(poolHours, 1),
            0.01,
          )
        const noise = 0.86 + random() * 0.28
        return { issue, rank: efficiency * noise + score * 0.18 }
      })
      .sort((a, b) => b.rank - a.rank)

    for (const { issue } of ordered) {
      if (canFit(issue, state)) include(issue, state)
    }

    const value = state.selected.reduce((sum, issue) => sum + (baseScores.get(issue.id) ?? 0), 0)
    if (value > bestValue) {
      bestValue = value
      bestSelection = state.selected
    }
  }

  // Deterministic local improvement pass: replace a selected order with a higher-value
  // deferred order whenever both budget and crew constraints remain feasible.
  let improved = true
  let passes = 0
  while (improved && passes < 4) {
    improved = false
    passes += 1
    const state = emptyState(config, teams)
    for (const issue of bestSelection) include(issue, state)
    const selectedIds = new Set(bestSelection.map((issue) => issue.id))
    const deferredCandidates = candidates
      .filter((issue) => !selectedIds.has(issue.id))
      .sort((a, b) => (baseScores.get(b.id) ?? 0) - (baseScores.get(a.id) ?? 0))

    const weakest = [...bestSelection].sort(
      (a, b) => (baseScores.get(a.id) ?? 0) - (baseScores.get(b.id) ?? 0),
    )

    for (const incoming of deferredCandidates.slice(0, 24)) {
      const incomingScore = baseScores.get(incoming.id) ?? 0
      for (const outgoing of weakest.slice(0, 12)) {
        if (outgoing.estimate.crewType !== incoming.estimate.crewType) continue
        if (incomingScore <= (baseScores.get(outgoing.id) ?? 0)) continue
        const budgetAfter =
          state.budgetRemaining + outgoing.estimate.cost - incoming.estimate.cost
        const crewAfter =
          state.crewRemaining[outgoing.estimate.crewType] +
          outgoing.estimate.hours -
          incoming.estimate.hours
        if (budgetAfter >= 0 && crewAfter >= 0) {
          bestSelection = bestSelection
            .filter((issue) => issue.id !== outgoing.id)
            .concat(incoming)
          improved = true
          break
        }
      }
      if (improved) break
    }
  }

  const scoreMap = baseScores
  const optimizedMetrics = metricsFor(bestSelection, (issue) => scoreMap.get(issue.id) ?? 0)
  const currentMetrics = metricsFor(currentSelection, (issue) => scoreMap.get(issue.id) ?? 0)

  const selectedTeams = new Map<CrewType, MaintenanceTeam[]>()
  for (const type of CREW_TYPES) {
    selectedTeams.set(
      type,
      teams.filter((team) => team.crewType === type),
    )
  }
  const assignedHours = new Map(teams.map((team) => [team.id, 0]))
  const sortedSelected = [...bestSelection].sort(
    (a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0),
  )

  const allocations: Allocation[] = sortedSelected.map((issue, index) => {
    const eligibleTeams = [...(selectedTeams.get(issue.estimate.crewType) ?? [])]
      .filter((team) => team.id !== 'TEAM-UT-03')
      .sort(
        (a, b) =>
          (config.hoursPerTeam - (assignedHours.get(a.id) ?? 0)) -
          (config.hoursPerTeam - (assignedHours.get(b.id) ?? 0)),
      )
    const team = eligibleTeams[0] ?? teams[0]
    const startHour = assignedHours.get(team.id) ?? 0
    assignedHours.set(team.id, startHour + issue.estimate.hours)
    const score = Math.round(scoreMap.get(issue.id) ?? 0)
    const reason =
      score >= 78
        ? 'High public-safety exposure and top-quartile weighted impact'
        : score >= 62
          ? 'Efficient repair with elevated severity inside a verified cluster'
          : 'Resource-efficient work order that closes multiple civic signals'

    return {
      issueId: issue.id,
      teamId: team.id,
      order: index + 1,
      startHour,
      endHour: startHour + issue.estimate.hours,
      score,
      cost: issue.estimate.cost,
      reason,
    }
  })

  const stateAfter = emptyState(config, teams)
  for (const issue of bestSelection) include(issue, stateAfter)
  const deferred: DeferredIssue[] = candidates
    .filter((issue) => !bestSelection.some((selected) => selected.id === issue.id))
    .sort((a, b) => (scoreMap.get(b.id) ?? 0) - (scoreMap.get(a.id) ?? 0))
    .map((issue) => {
      const costGap = issue.estimate.cost > stateAfter.budgetRemaining
      const hoursGap = issue.estimate.hours > stateAfter.crewRemaining[issue.estimate.crewType]
      const reason: DeferredIssue['reason'] = costGap
        ? 'Budget limit'
        : hoursGap
          ? 'Crew hours'
          : 'Lower priority'
      const detail = costGap
        ? `Requires ${Math.round(issue.estimate.cost / 1000)}k more budget than the remaining envelope.`
        : hoursGap
          ? `No remaining ${issue.estimate.crewType.toLowerCase()} crew capacity in this plan.`
          : 'Feasible, but displaces a higher weighted-impact work order at the same resource cost.'
      return {
        issueId: issue.id,
        score: Math.round(scoreMap.get(issue.id) ?? 0),
        reason,
        detail,
      }
    })

  const improvement =
    currentMetrics.impactScore > 0
      ? Math.round(
          ((optimizedMetrics.impactScore - currentMetrics.impactScore) /
            currentMetrics.impactScore) *
            100,
        )
      : 0
  const firstCritical = sortedSelected.find((issue) => issue.severity === 'critical')
  const totalHours = teams.length * config.hoursPerTeam

  const explanation = buildOptimizerNarrative({
    budgetUsed: optimizedMetrics.costUsed,
    issuesAddressed: optimizedMetrics.issuesAddressed,
    criticalResolved: optimizedMetrics.criticalResolved,
    teams: teams.length,
    improvement,
    currentIssues: currentMetrics.issuesAddressed,
    hoursUsed: optimizedMetrics.hoursUsed,
    totalHours,
    firstCritical: firstCritical?.title,
  })

  if (currentMetrics.impactScore < optimizedMetrics.impactScore) {
    explanation.push(
      `Against the severity-first baseline, the optimised plan creates ${Math.max(0, optimizedMetrics.issuesAddressed - currentMetrics.issuesAddressed)} additional interventions and protects ${Math.max(0, optimizedMetrics.peopleProtected - currentMetrics.peopleProtected).toLocaleString('en-IN')} more people within the same envelope.`,
    )
  }

  return {
    generatedAt: new Date().toISOString(),
    config: {
      ...config,
      teams: teams.length,
      weights: { ...config.weights },
    },
    optimizer: options.source ?? 'demo-constraint-solver',
    selected: allocations,
    deferred,
    metrics: optimizedMetrics,
    currentMetrics,
    explanation,
    diagnostics: {
      budgetUtilization: Math.round((optimizedMetrics.costUsed / config.budget) * 100),
      laborUtilization: Math.round((optimizedMetrics.hoursUsed / totalHours) * 100),
      objectiveValue: optimizedMetrics.impactScore,
      searchSpace: `${candidates.length} orders × ${teams.length} crews × 500 restarts`,
      solveMs: Math.max(8, Math.round(performance.now() - startedAt)),
    },
  }
}
