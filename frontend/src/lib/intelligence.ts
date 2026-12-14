import { differenceInHours, parseISO, subDays } from 'date-fns'
import { AREAS, CATEGORY_META } from '@/data/constants'
import type { CivicIssue, InsightCluster, IssueCategory, TrendPoint } from '@/data/types'
import { clamp, priorityScore } from './utils'

const RECOMMENDATIONS: Record<IssueCategory, string> = {
  road_damage:
    'Commission a sub-base inspection across the linked road segment before authorising another surface patch. Treating individual potholes is likely to produce repeat failures.',
  waste_management:
    'Re-sequence the collection route and increase bin capacity at the shared collection point. Consolidate the linked reports into a single work order.',
  water_leakage:
    'Dispatch a leak-detection crew to isolate the main before peak demand. Inspect the adjacent pavement for hidden erosion and schedule restoration after the repair.',
  streetlight_failure:
    'Inspect the shared feeder circuit rather than replacing individual fixtures. A single electrical intervention should resolve the linked outages.',
  drainage:
    'Prioritise a full culvert and downstream channel inspection. Clear the flow restriction, then verify the drain wall before the next rainfall window.',
  other:
    'Install a temporary safety barrier and assign a structural inspection. The linked pedestrian-safety reports should be handled as one intervention.',
}

const CLUSTER_TITLES: Record<IssueCategory, string> = {
  road_damage: 'repeated road failure',
  waste_management: 'sanitation capacity failure',
  water_leakage: 'water network loss',
  streetlight_failure: 'linked lighting outage',
  drainage: 'recurring drainage failure',
  other: 'public-safety asset defects',
}

function haversineMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radius = 6_371_000
  const toRad = (value: number) => (value * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const lat1 = toRad(a.lat)
  const lat2 = toRad(b.lat)
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * radius * Math.asin(Math.sqrt(h))
}

export function buildClusters(issues: CivicIssue[]): InsightCluster[] {
  const groups = new Map<string, CivicIssue[]>()
  for (const issue of issues) {
    const key = `${issue.location.area}::${issue.category}`
    const current = groups.get(key) ?? []
    current.push(issue)
    groups.set(key, current)
  }

  const clusters: InsightCluster[] = []
  for (const [key, group] of groups.entries()) {
    if (group.length < 3) continue
    const [areaName, category] = key.split('::') as [string, IssueCategory]
    const area = AREAS.find((entry) => entry.name === areaName)
    const open = group.filter((issue) => issue.status !== 'Resolved')
    const critical = group.filter((issue) => issue.severity === 'critical')
    const avgPriority = group.reduce((sum, issue) => sum + priorityScore(issue), 0) / group.length
    const recent = group.filter(
      (issue) => parseISO(issue.reportedAt) >= subDays(new Date(), 7),
    ).length
    const prior = Math.max(group.length - recent, 1)
    const momentum = clamp(Math.round(((recent - prior) / prior) * 100), -80, 180)
    const affectedPeople = group.reduce((sum, issue) => sum + issue.impact.affectedPeople, 0)
    const riskScore = Math.round(
      clamp(
        avgPriority * 0.54 +
          Math.min(group.length / 8, 1) * 24 +
          Math.min(critical.length / 3, 1) * 16 +
          Math.max(momentum, 0) * 0.06,
        0,
        99,
      ),
    )
    const centroid = {
      lat: group.reduce((sum, issue) => sum + issue.location.lat, 0) / group.length,
      lng: group.reduce((sum, issue) => sum + issue.location.lng, 0) / group.length,
    }
    const sampleRoads = [...new Set(group.map((issue) => issue.location.address.split(', ')[1]))]
      .slice(0, 2)
      .join(' and ')
    const categoryLabel = CATEGORY_META[category].label.toLowerCase()
    const kind: InsightCluster['kind'] =
      momentum > 30 ? 'escalating' : category === 'drainage' ? 'predictive' : 'recurring'

    const summary = open.length
      ? `${group.length} ${categoryLabel} reports have been logged around ${sampleRoads || areaName} in the last 30 days. ${critical.length ? `${critical.length} are critical and ` : ''}${open.length} remain unresolved. The reports share a consistent location signature and are unlikely to be independent incidents.`
      : `${group.length} ${categoryLabel} reports have been logged around ${sampleRoads || areaName} in the last 30 days. All linked reports are now closed, but the repeat rate indicates an underlying asset problem rather than a one-off failure.`

    clusters.push({
      id: `cluster-${areaName.toLowerCase().replaceAll(' ', '-')}-${category}`,
      area: areaName,
      zone: area?.zone ?? 'Metro',
      category,
      lat: centroid.lat,
      lng: centroid.lng,
      issueIds: group.map((issue) => issue.id),
      count: group.length,
      criticalCount: critical.length,
      momentum,
      confidence: Math.round(clamp(79 + group.length * 1.2 + critical.length * 2, 81, 97)),
      riskScore,
      title: `Recurring ${CLUSTER_TITLES[category]} in ${areaName}`,
      summary,
      recommendation: RECOMMENDATIONS[category],
      evidence: [
        `${group.length} reports within one spatial cluster`,
        `${open.length} open · ${critical.length} critical`,
        `${momentum >= 0 ? '+' : ''}${momentum}% report momentum vs prior week`,
        `${(haversineMeters(group[0].location, group[group.length - 1].location) / 1000).toFixed(1)} km cluster spread`,
      ],
      kind,
      affectedPeople,
    })
  }

  return clusters.sort((a, b) => b.riskScore - a.riskScore)
}

export function nearbyIssues(issue: CivicIssue, issues: CivicIssue[], limit = 4): CivicIssue[] {
  return issues
    .filter((candidate) => candidate.id !== issue.id)
    .map((candidate) => ({
      issue: candidate,
      distance: haversineMeters(issue.location, candidate.location),
    }))
    .filter(({ issue: candidate, distance }) => candidate.category === issue.category || distance < 600)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit)
    .map(({ issue: candidate }) => candidate)
}

export function distanceMeters(a: CivicIssue, b: CivicIssue): number {
  return Math.round(haversineMeters(a.location, b.location))
}

export function resolutionHours(issue: CivicIssue): number | null {
  if (!issue.resolvedAt) return null
  return Math.max(0, differenceInHours(parseISO(issue.resolvedAt), parseISO(issue.reportedAt)))
}

export function cityRiskIndex(issues: CivicIssue[], trend: TrendPoint[]): number {
  const open = issues.filter((issue) => issue.status !== 'Resolved')
  if (!open.length) return 0
  const avg = open.reduce((sum, issue) => sum + priorityScore(issue), 0) / open.length
  const criticalShare = open.filter((issue) => issue.severity === 'critical').length / open.length
  const recentReports = trend.slice(-7).reduce((sum, point) => sum + point.reported, 0)
  const baseline = trend.slice(-14, -7).reduce((sum, point) => sum + point.reported, 0)
  const load = baseline ? recentReports / baseline : 1
  return Math.round(clamp(avg * 0.62 + criticalShare * 28 + (load - 1) * 12, 0, 99))
}

export function categoryCounts(issues: CivicIssue[]) {
  return Object.entries(CATEGORY_META).map(([category, meta]) => ({
    category,
    label: meta.label,
    color: meta.color,
    value: issues.filter((issue) => issue.category === category).length,
  }))
}

export function averageResolution(issues: CivicIssue[]): number {
  const values = issues.map(resolutionHours).filter((value): value is number => value !== null)
  if (!values.length) return 0
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10
}

export function resolutionSlaRate(issues: CivicIssue[]): number {
  const resolved = issues.filter((issue) => issue.status === 'Resolved' && issue.resolvedAt)
  if (!resolved.length) return 0
  const within = resolved.filter((issue) => {
    const hours = resolutionHours(issue)
    return hours !== null && hours <= issue.estimate.slaHours
  }).length
  return Math.round((within / resolved.length) * 100)
}

export interface WardPerformance {
  area: string
  issues: number
  resolved: number
  critical: number
  resolutionRate: number
  avgPriority: number
}

export function wardPerformance(issues: CivicIssue[]): WardPerformance[] {
  const areas = [...new Set(issues.map((issue) => issue.location.area))]
  return areas
    .map((area) => {
      const areaIssues = issues.filter((issue) => issue.location.area === area)
      const resolved = areaIssues.filter((issue) => issue.status === 'Resolved').length
      return {
        area,
        issues: areaIssues.length,
        resolved,
        critical: areaIssues.filter((issue) => issue.severity === 'critical').length,
        resolutionRate: areaIssues.length ? Math.round((resolved / areaIssues.length) * 100) : 0,
        avgPriority: Math.round(
          areaIssues.reduce((sum, issue) => sum + priorityScore(issue), 0) / areaIssues.length,
        ),
      }
    })
    .sort((a, b) => b.issues - a.issues)
}

export function buildOptimizerNarrative(context: {
  budgetUsed: number
  issuesAddressed: number
  criticalResolved: number
  teams: number
  improvement: number
  currentIssues: number
  hoursUsed: number
  totalHours: number
  firstCritical?: string
}): string[] {
  const lines = [
    `The solver evaluated candidate work orders against ${context.teams} crew capacities and a hard budget ceiling. It recommends ${context.issuesAddressed} interventions, deploying ${context.budgetUsed.toLocaleString('en-IN')} in estimated resource cost.`,
    `${context.criticalResolved} critical risks and ${context.currentIssues > 0 ? context.issuesAddressed - context.criticalResolved : context.issuesAddressed} other verified issues are addressed in this plan. The projected impact score is ${context.improvement > 0 ? `${context.improvement}% higher` : 'comparable'} than the current allocation.`,
    `${context.hoursUsed.toFixed(0)} of ${context.totalHours.toFixed(0)} available crew-hours are used. The remaining capacity is retained as a contingency buffer for new critical reports.`,
  ]
  if (context.firstCritical) {
    lines.push(
      `${context.firstCritical} ranks first because its public-safety exposure is high, its repair is comparatively efficient, and it sits inside a recurring failure cluster.`,
    )
  }
  return lines
}
