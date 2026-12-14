import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import type { CivicIssue, Severity } from '@/data/types'
import { SEVERITY_META } from '@/data/constants'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(Math.round(value))
}

export function formatCurrency(value: number, precise = false): string {
  if (value >= 10_000_000) {
    return `₹${(value / 10_000_000).toFixed(precise ? 2 : 1)}Cr`
  }
  if (value >= 100_000) {
    return `₹${(value / 100_000).toFixed(precise ? 2 : 1)}L`
  }
  if (value >= 1_000) {
    return `₹${(value / 1_000).toFixed(precise ? 1 : 0)}k`
  }
  return `₹${Math.round(value)}`
}

export function formatCurrencyFull(value: number): string {
  return `₹${new Intl.NumberFormat('en-IN').format(Math.round(value))}`
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return `${Math.round(value)}`
}

export function formatPercent(value: number, digits = 0): string {
  return `${value.toFixed(digits)}%`
}

export function relativeTime(dateString: string): string {
  const date = new Date(dateString)
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 30) return `${days}d ago`
  return `${Math.floor(days / 30)}mo ago`
}

export function formatDate(dateString: string, withTime = false): string {
  const date = new Date(dateString)
  return new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(date)
}

export function formatShortDate(dateString: string): string {
  return new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short' }).format(
    new Date(dateString),
  )
}

export function severityRank(severity: Severity): number {
  return SEVERITY_META[severity].rank
}

export function priorityScore(issue: CivicIssue): number {
  const populationScore = clamp((Math.log10(Math.max(issue.impact.affectedPeople, 10)) - 1) * 32, 0, 100)
  return Math.round(
    issue.impact.safetyRisk * 0.42 +
      issue.ai.severityScore * 0.36 +
      populationScore * 0.22,
  )
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export function normalizeWeights(weights: { safety: number; severity: number; population: number }) {
  const total = weights.safety + weights.severity + weights.population
  if (total === 0) return { safety: 1 / 3, severity: 1 / 3, population: 1 / 3 }
  return {
    safety: weights.safety / total,
    severity: weights.severity / total,
    population: weights.population / total,
  }
}

export function downloadCsv(filename: string, rows: Array<Array<string | number>>) {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = String(cell)
          return `"${value.replaceAll('"', '""')}"`
        })
        .join(','),
    )
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`
}

export function getStatusProgress(status: CivicIssue['status']): number {
  return (
    {
      Reported: 8,
      Verified: 32,
      Assigned: 56,
      'In Progress': 78,
      Resolved: 100,
    }[status] ?? 0
  )
}

export function titleCase(value: string): string {
  return value.replaceAll('_', ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}
