import type { CivicIssue, OptimizerConfig, OptimizerResult } from '@/data/types'

export function getApiUrl(): string | null {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  return configured ? configured.replace(/\/$/, '') : null
}

/**
 * Ask the FastAPI service for a real OR-Tools CP-SAT plan.
 *
 * The backend is optional. Callers must fall back to the local deterministic
 * solver if this throws, and must keep the returned `optimizer` label visible.
 */
export async function solveOptimizerBackend(
  issues: CivicIssue[],
  config: OptimizerConfig,
): Promise<OptimizerResult> {
  const apiUrl = getApiUrl()
  if (!apiUrl) {
    throw new Error('VITE_API_URL is not configured.')
  }

  const response = await fetch(`${apiUrl}/api/optimize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      issues,
      config,
      explainWithGemini: true,
    }),
    signal: AbortSignal.timeout(45_000),
  })

  if (!response.ok) {
    let detail = `HTTP ${response.status}`
    try {
      const payload = (await response.json()) as { detail?: string }
      if (payload.detail) detail = payload.detail
    } catch {
      // Keep the status code when the error body is not JSON.
    }
    throw new Error(`Optimizer API rejected the request: ${detail}`)
  }

  const payload = (await response.json()) as Partial<OptimizerResult>
  const valid =
    payload.optimizer === 'ortools-cp-sat' &&
    Array.isArray(payload.selected) &&
    Array.isArray(payload.deferred) &&
    Array.isArray(payload.explanation) &&
    payload.metrics &&
    payload.currentMetrics &&
    payload.diagnostics &&
    payload.config

  if (!valid) {
    throw new Error('Optimizer API returned an incomplete plan.')
  }

  return payload as OptimizerResult
}
