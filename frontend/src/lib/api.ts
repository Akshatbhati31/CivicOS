import { AREAS, CATEGORY_META, TEAMS } from '@/data/constants'
import type {
  AuthTokenResponse,
  BackendComplaintRead,
  BackendHealthResponse,
  BackendUser,
  CivicIssue,
  ComplaintPageResponse,
  CrewType,
  IntegrationStatusResponse,
  IssueCategory,
  IssueStatus,
  OptimizerConfig,
  OptimizerResult,
  Severity,
  UserPageResponse,
  UserRole,
} from '@/data/types'

const API_URL_OVERRIDE_KEY = 'civic-os.api-url.v1'

export class ApiError extends Error {
  status: number
  detail: string

  constructor(status: number, detail: string) {
    super(detail)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

export function getConfiguredEnvApiUrl(): string | null {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim()
  return configured ? configured.replace(/\/$/, '') : null
}

export function getApiUrlOverride(): string | null {
  try {
    const raw = window.localStorage.getItem(API_URL_OVERRIDE_KEY)?.trim()
    return raw ? raw.replace(/\/$/, '') : null
  } catch {
    return null
  }
}

export function setApiUrlOverride(url: string | null) {
  try {
    if (!url || !url.trim()) {
      window.localStorage.removeItem(API_URL_OVERRIDE_KEY)
    } else {
      window.localStorage.setItem(API_URL_OVERRIDE_KEY, url.trim().replace(/\/$/, ''))
    }
  } catch {
    // Ignore storage errors in restricted environments.
  }
}

export function getApiUrl(): string | null {
  return getApiUrlOverride() ?? getConfiguredEnvApiUrl()
}

async function parseErrorDetail(response: Response): Promise<string> {
  let detail = `HTTP ${response.status}`
  try {
    const payload = (await response.json()) as { detail?: string | Array<{ msg?: string }> }
    if (typeof payload.detail === 'string' && payload.detail.trim()) {
      detail = payload.detail
    } else if (Array.isArray(payload.detail) && payload.detail[0]?.msg) {
      detail = payload.detail[0].msg
    }
  } catch {
    // Keep HTTP status fallback when response is not JSON.
  }
  return detail
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { token?: string | null; timeoutMs?: number } = {},
): Promise<T> {
  const apiUrl = getApiUrl()
  if (!apiUrl) {
    throw new ApiError(0, 'Backend API URL is not configured.')
  }
  const { token, timeoutMs = 15_000, headers, ...rest } = options
  const mergedHeaders = new Headers(headers)
  if (token) {
    mergedHeaders.set('Authorization', `Bearer ${token}`)
  }

  const response = await fetch(`${apiUrl}${path}`, {
    ...rest,
    headers: mergedHeaders,
    signal: AbortSignal.timeout(timeoutMs),
  })

  if (!response.ok) {
    const detail = await parseErrorDetail(response)
    throw new ApiError(response.status, detail)
  }

  if (response.status === 204) {
    return undefined as T
  }

  return (await response.json()) as T
}

export async function fetchHealth(): Promise<BackendHealthResponse> {
  return apiFetch<BackendHealthResponse>('/api/health', { timeoutMs: 6_000 })
}

export async function fetchIntegrationsStatus(
  probe = false,
): Promise<IntegrationStatusResponse> {
  return apiFetch<IntegrationStatusResponse>(
    `/api/integrations/status?probe=${probe ? 'true' : 'false'}`,
    { timeoutMs: 8_000 },
  )
}

// ---------------------------------------------------------------------------
// Authentication & Users
// ---------------------------------------------------------------------------

export async function registerUser(payload: {
  email: string
  full_name: string
  password: string
}): Promise<BackendUser> {
  return apiFetch<BackendUser>('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function loginUser(payload: {
  email: string
  password: string
}): Promise<AuthTokenResponse> {
  const body = new URLSearchParams()
  body.set('username', payload.email)
  body.set('password', payload.password)

  return apiFetch<AuthTokenResponse>('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })
}

export async function fetchCurrentUser(token: string): Promise<BackendUser> {
  return apiFetch<BackendUser>('/api/auth/me', { token })
}

export async function listUsers(
  token: string,
  params: { page?: number; page_size?: number; search?: string; role?: UserRole; is_active?: boolean } = {},
): Promise<UserPageResponse> {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.page_size) qs.set('page_size', String(params.page_size))
  if (params.search) qs.set('search', params.search)
  if (params.role) qs.set('role', params.role)
  if (params.is_active !== undefined) qs.set('is_active', String(params.is_active))
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiFetch<UserPageResponse>(`/api/users${suffix}`, { token })
}

export async function createUserAdmin(
  token: string,
  payload: { email: string; full_name: string; password: string; role: UserRole },
): Promise<BackendUser> {
  return apiFetch<BackendUser>('/api/users', {
    method: 'POST',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function updateUser(
  token: string,
  userId: string,
  payload: {
    email?: string
    full_name?: string
    password?: string
    role?: UserRole
    is_active?: boolean
  },
): Promise<BackendUser> {
  return apiFetch<BackendUser>(`/api/users/${userId}`, {
    method: 'PATCH',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function deactivateUserAdmin(token: string, userId: string): Promise<void> {
  await apiFetch<void>(`/api/users/${userId}`, {
    method: 'DELETE',
    token,
  })
}

// ---------------------------------------------------------------------------
// Complaints CRUD
// ---------------------------------------------------------------------------

export interface ComplaintCreatePayload {
  title: string
  description: string
  category: IssueCategory
  severity: Severity
  location: {
    area: string
    address: string
    ward?: string | null
    latitude?: number | null
    longitude?: number | null
  }
  estimated_cost: number
  estimated_hours: number
  sla_hours: number
  crew_type: CrewType
  safety_risk: number
  affected_people: number
  priority_score?: number | null
  ai_metadata?: Record<string, unknown> | null
  images?: Array<{
    url: string
    caption?: string | null
    mime_type?: string | null
  }>
}

export interface ComplaintUpdatePayload {
  title?: string
  description?: string
  category?: IssueCategory
  severity?: Severity
  status?: IssueStatus
  location?: {
    area: string
    address: string
    ward?: string | null
    latitude?: number | null
    longitude?: number | null
  }
  estimated_cost?: number
  estimated_hours?: number
  sla_hours?: number
  crew_type?: CrewType
  safety_risk?: number
  affected_people?: number
  priority_score?: number
  assigned_team_id?: string | null
  ai_metadata?: Record<string, unknown> | null
  status_note?: string | null
}

export async function listComplaints(
  token: string,
  params: {
    page?: number
    page_size?: number
    search?: string
    status?: IssueStatus
    severity?: Severity
    category?: IssueCategory
    area?: string
    sort_by?: 'reported_at' | 'updated_at' | 'priority' | 'severity'
    sort_direction?: 'asc' | 'desc'
  } = {},
): Promise<ComplaintPageResponse> {
  const qs = new URLSearchParams()
  if (params.page) qs.set('page', String(params.page))
  if (params.page_size) qs.set('page_size', String(params.page_size))
  if (params.search) qs.set('search', params.search)
  if (params.status) qs.set('status', params.status)
  if (params.severity) qs.set('severity', params.severity)
  if (params.category) qs.set('category', params.category)
  if (params.area) qs.set('area', params.area)
  if (params.sort_by) qs.set('sort_by', params.sort_by)
  if (params.sort_direction) qs.set('sort_direction', params.sort_direction)
  const suffix = qs.toString() ? `?${qs.toString()}` : ''
  return apiFetch<ComplaintPageResponse>(`/api/complaints${suffix}`, { token })
}

export async function createComplaint(
  token: string,
  payload: ComplaintCreatePayload,
): Promise<BackendComplaintRead> {
  return apiFetch<BackendComplaintRead>('/api/complaints', {
    method: 'POST',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function getComplaint(
  token: string,
  identifier: string,
): Promise<BackendComplaintRead> {
  return apiFetch<BackendComplaintRead>(`/api/complaints/${encodeURIComponent(identifier)}`, {
    token,
  })
}

export async function updateComplaint(
  token: string,
  identifier: string,
  payload: ComplaintUpdatePayload,
): Promise<BackendComplaintRead> {
  return apiFetch<BackendComplaintRead>(`/api/complaints/${encodeURIComponent(identifier)}`, {
    method: 'PATCH',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

export async function deleteComplaintAdmin(token: string, identifier: string): Promise<void> {
  await apiFetch<void>(`/api/complaints/${encodeURIComponent(identifier)}`, {
    method: 'DELETE',
    token,
  })
}

export function mapBackendComplaintToIssue(item: BackendComplaintRead): CivicIssue {
  const areaEntry = AREAS.find(
    (entry) => entry.name.toLowerCase() === item.location.area.toLowerCase(),
  )
  const meta = CATEGORY_META[item.category] ?? CATEGORY_META.other
  const aiMeta = (item.ai_metadata ?? {}) as Record<string, unknown>

  const severityScore =
    typeof aiMeta.severityScore === 'number'
      ? aiMeta.severityScore
      : item.severity === 'critical'
        ? 92
        : item.severity === 'high'
          ? 78
          : item.severity === 'medium'
            ? 58
            : 29
  const confidence = typeof aiMeta.confidence === 'number' ? aiMeta.confidence : 86
  const classification =
    typeof aiMeta.classification === 'string' && aiMeta.classification
      ? aiMeta.classification
      : `${meta.label} signal`
  const analysis =
    typeof aiMeta.analysis === 'string' && aiMeta.analysis
      ? aiMeta.analysis
      : `${classification} persisted in URBANTIQ PostgreSQL register.`
  const tags = Array.isArray(aiMeta.tags)
    ? aiMeta.tags.map(String)
    : [item.category, item.severity]
  const evidence = Array.isArray(aiMeta.evidence)
    ? aiMeta.evidence.map(String)
    : ['Persisted via URBANTIQ FastAPI complaint register']

  const matchedTeam = item.assigned_team
    ? TEAMS.find(
        (team) =>
          team.id === item.assigned_team?.code ||
          team.name.toLowerCase() === item.assigned_team?.name.toLowerCase(),
      )?.id ?? item.assigned_team.id
    : undefined

  return {
    id: item.reference_code,
    backendId: item.id,
    isBackend: true,
    title: item.title,
    description: item.description,
    category: item.category,
    severity: item.severity,
    status: item.status,
    reportedAt: item.reported_at,
    updatedAt: item.updated_at,
    resolvedAt: item.resolved_at ?? undefined,
    location: {
      lat: item.location.latitude ?? areaEntry?.lat ?? 12.9629,
      lng: item.location.longitude ?? areaEntry?.lng ?? 77.6291,
      address: item.location.address,
      area: item.location.area,
      ward: item.location.ward ?? areaEntry?.ward ?? 'Ward 84',
      zone: areaEntry?.zone ?? 'Metro',
    },
    reporter: {
      name: item.reporter?.full_name ?? 'Citizen reporter',
      type: item.reporter?.role === 'operator' || item.reporter?.role === 'admin' ? 'Field crew' : 'Citizen',
    },
    ai: {
      severityScore,
      confidence,
      classification,
      analysis,
      tags,
      evidence,
      predicted: Boolean(aiMeta.predicted ?? true),
    },
    impact: {
      safetyRisk: item.safety_risk,
      affectedPeople: item.affected_people,
      exposure: 'Verified backend record',
    },
    estimate: {
      cost: item.estimated_cost,
      hours: item.estimated_hours,
      crewType: item.crew_type,
      slaHours: item.sla_hours,
    },
    assignedTeamId: matchedTeam,
    image: item.images[0]?.url || meta.imageA,
    notes: item.status_history.map((entry) => ({
      id: entry.id,
      author: entry.changed_by?.full_name ?? 'URBANTIQ System',
      message: entry.note || `Status set to ${entry.status}.`,
      createdAt: entry.changed_at,
      kind: entry.status === 'Assigned' ? 'assignment' : 'status',
    })),
    source: 'citizen',
  }
}

// ---------------------------------------------------------------------------
// OR-Tools CP-SAT Optimizer
// ---------------------------------------------------------------------------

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
    const detail = await parseErrorDetail(response)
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
