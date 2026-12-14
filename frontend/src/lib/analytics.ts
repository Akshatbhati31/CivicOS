import { addHours, eachDayOfInterval, format, startOfDay, subDays } from 'date-fns'
import type { CivicIssue, TrendPoint } from '@/data/types'

export function buildCityTrend(issues: CivicIssue[], days = 30): TrendPoint[] {
  const end = new Date()
  const start = subDays(end, days - 1)
  const dates = eachDayOfInterval({ start, end })
  return dates.map((date) => {
    const dayStart = startOfDay(date)
    const dayEnd = addHours(dayStart, 24)
    const reported = issues.filter((issue) => {
      const value = new Date(issue.reportedAt)
      return value >= dayStart && value < dayEnd
    })
    const resolved = issues.filter((issue) => {
      if (!issue.resolvedAt) return false
      const value = new Date(issue.resolvedAt)
      return value >= dayStart && value < dayEnd
    })
    return {
      date: date.toISOString(),
      label: format(date, 'd MMM'),
      reported: reported.length,
      resolved: resolved.length,
      critical: reported.filter((issue) => issue.severity === 'critical').length,
      avgResponse: 8.4,
    }
  })
}

export function windowDelta(series: number[]): number {
  if (series.length < 14) return 0
  const recent = series.slice(-7).reduce((sum, value) => sum + value, 0)
  const previous = series.slice(-14, -7).reduce((sum, value) => sum + value, 0)
  if (!previous) return 0
  return Math.round(((recent - previous) / previous) * 100)
}

export function trendWindows(trend: TrendPoint[]) {
  const recent = trend.slice(-7)
  const previous = trend.slice(-14, -7)
  return {
    recentReports: recent.reduce((sum, point) => sum + point.reported, 0),
    previousReports: previous.reduce((sum, point) => sum + point.reported, 0),
    recentResolved: recent.reduce((sum, point) => sum + point.resolved, 0),
    previousResolved: previous.reduce((sum, point) => sum + point.resolved, 0),
  }
}

export function severityCounts(issues: CivicIssue[]) {
  return {
    critical: issues.filter((issue) => issue.severity === 'critical').length,
    high: issues.filter((issue) => issue.severity === 'high').length,
    medium: issues.filter((issue) => issue.severity === 'medium').length,
    low: issues.filter((issue) => issue.severity === 'low').length,
  }
}

export function statusCounts(issues: CivicIssue[]) {
  return {
    reported: issues.filter((issue) => issue.status === 'Reported').length,
    verified: issues.filter((issue) => issue.status === 'Verified').length,
    assigned: issues.filter((issue) => issue.status === 'Assigned').length,
    inProgress: issues.filter((issue) => issue.status === 'In Progress').length,
    resolved: issues.filter((issue) => issue.status === 'Resolved').length,
  }
}
