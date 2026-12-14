export type IssueCategory =
  | 'road_damage'
  | 'waste_management'
  | 'water_leakage'
  | 'streetlight_failure'
  | 'drainage'
  | 'other'

export type Severity = 'critical' | 'high' | 'medium' | 'low'

export type IssueStatus = 'Reported' | 'Verified' | 'Assigned' | 'In Progress' | 'Resolved'

export type CrewType = 'Roadworks' | 'Sanitation' | 'Utilities' | 'Electrical' | 'General'

export interface GeoPoint {
  lat: number
  lng: number
}

export interface IssueLocation extends GeoPoint {
  address: string
  area: string
  ward: string
  zone: string
}

export interface IssueAiAnalysis {
  severityScore: number
  confidence: number
  classification: string
  analysis: string
  tags: string[]
  evidence: string[]
  predicted: boolean
}

export interface IssueEstimate {
  cost: number
  hours: number
  crewType: CrewType
  slaHours: number
}

export interface IssueNote {
  id: string
  author: string
  message: string
  createdAt: string
  kind: 'note' | 'status' | 'assignment' | 'ai'
}

export interface CivicIssue {
  id: string
  backendId?: string
  isBackend?: boolean
  title: string
  description: string
  category: IssueCategory
  severity: Severity
  status: IssueStatus
  reportedAt: string
  updatedAt: string
  resolvedAt?: string
  location: IssueLocation
  reporter: {
    name: string
    type: 'Citizen' | 'Field crew' | 'IoT sensor'
  }
  ai: IssueAiAnalysis
  impact: {
    safetyRisk: number
    affectedPeople: number
    exposure: string
  }
  estimate: IssueEstimate
  assignedTeamId?: string
  image: string
  notes: IssueNote[]
  source: 'demo' | 'citizen'
}

export interface MaintenanceTeam {
  id: string
  name: string
  crewType: CrewType
  status: 'Available' | 'On assignment' | 'Off shift'
  crewSize: number
  utilization: number
  base: string
  shift: string
  lead: string
  color: string
}

export interface CityProfile {
  name: string
  shortName: string
  code: string
  country: string
  timezone: string
  population: string
  center: GeoPoint
  area: string
}

export interface InsightCluster {
  id: string
  area: string
  zone: string
  category: IssueCategory
  lat: number
  lng: number
  issueIds: string[]
  count: number
  criticalCount: number
  momentum: number
  confidence: number
  riskScore: number
  title: string
  summary: string
  recommendation: string
  evidence: string[]
  kind: 'recurring' | 'escalating' | 'predictive' | 'operational'
  affectedPeople: number
}

export interface TrendPoint {
  date: string
  label: string
  reported: number
  resolved: number
  critical: number
  avgResponse: number
}

export interface NotificationItem {
  id: string
  title: string
  description: string
  time: string
  severity: Severity | 'info'
  read: boolean
  href?: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  createdAt: string
}

export type SortDirection = 'asc' | 'desc'

export interface IssueFilters {
  search: string
  category: IssueCategory | 'all'
  severity: Severity | 'all'
  status: IssueStatus | 'all'
  sortBy: 'reportedAt' | 'severity' | 'priority' | 'status'
  sortDirection: SortDirection
}

export interface OptimizerWeights {
  safety: number
  severity: number
  population: number
}

export interface OptimizerConfig {
  budget: number
  teams: number
  hoursPerTeam: number
  weights: OptimizerWeights
}

export interface OptimizerMetrics {
  costUsed: number
  hoursUsed: number
  issuesAddressed: number
  criticalResolved: number
  highResolved: number
  impactScore: number
  peopleProtected: number
  avgPriority: number
}

export interface Allocation {
  issueId: string
  teamId: string
  order: number
  startHour: number
  endHour: number
  score: number
  cost: number
  reason: string
}

export interface DeferredIssue {
  issueId: string
  score: number
  reason: 'Budget limit' | 'Crew hours' | 'Lower priority'
  detail: string
}

export interface PlanAiExplanation {
  source: 'gemini'
  model: string
  summary: string
  rationale: string[]
  tradeoffs: string[]
  caveats: string[]
}

export interface OptimizerResult {
  generatedAt: string
  config: OptimizerConfig
  optimizer: 'demo-constraint-solver' | 'ortools-cp-sat'
  selected: Allocation[]
  deferred: DeferredIssue[]
  metrics: OptimizerMetrics
  currentMetrics: OptimizerMetrics
  explanation: string[]
  aiExplanation?: PlanAiExplanation | null
  aiStatus?: 'ok' | 'not_configured' | 'failed' | 'skipped'
  explanationSource?: 'gemini' | 'deterministic'
  diagnostics: {
    budgetUtilization: number
    laborUtilization: number
    objectiveValue: number
    searchSpace: string
    solveMs: number
    solverStatus?: string
    cpSatWorkers?: number
    horizonHours?: number
  }
}

export interface ReportDraft {
  category: IssueCategory
  description: string
  address: string
  area: string
  lat?: number
  lng?: number
  reporterName: string
  imageName?: string
  imageDataUrl?: string
}

export interface AiClassification {
  category: IssueCategory
  severity: Severity
  confidence: number
  summary: string
  signals: string[]
  suggestedCrew: CrewType
  safetyRisk: number
  source: 'demo-rules' | 'gemini'
  model?: string | null
  notice?: string
  imageName?: string
}

export type UserRole = 'citizen' | 'operator' | 'admin'

export interface BackendUser {
  id: string
  email: string
  full_name: string
  role: UserRole
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface AuthTokenResponse {
  access_token: string
  token_type: 'bearer'
  expires_in: number
  user: BackendUser
}

export interface UserPageResponse {
  items: BackendUser[]
  total: number
  page: number
  page_size: number
  pages: number
}

export interface BackendHealthResponse {
  status: 'ok' | 'degraded'
  service: string
  version: string
  demoMode: boolean
  optimizer: string
  ai: {
    provider: string
    configured: boolean
    model: string | null
    fallback: string
  }
  database: {
    provider: string
    configured: boolean
    status: string
    detail: string
  }
  auth: {
    provider: string
    configured: boolean
    algorithm: string
    access_token_expire_minutes: number
    detail: string
  }
  timestamp: string
}

export interface IntegrationStatusResponse {
  gemini: {
    configured: boolean
    provider: string
    model: string | null
    fallback: string
    source_labels: string[]
  }
  database: {
    provider: string
    configured: boolean
    status: string
    detail: string
  }
  auth: {
    provider: string
    configured: boolean
    algorithm: string
    access_token_expire_minutes: number
    detail: string
  }
  optimizer: {
    solver: string
    time_limit_seconds: number
    max_issues: number
  }
}

export interface BackendComplaintRead {
  id: string
  reference_code: string
  title: string
  description: string
  category: IssueCategory
  severity: Severity
  status: IssueStatus
  priority_score: number
  safety_risk: number
  affected_people: number
  estimated_cost: number
  estimated_hours: number
  sla_hours: number
  crew_type: CrewType
  ai_metadata: Record<string, unknown> | null
  reporter: {
    id: string
    email: string
    full_name: string
    role: UserRole
  } | null
  location: {
    id: string
    area: string
    address: string
    ward: string | null
    latitude: number | null
    longitude: number | null
    created_at: string
  }
  assigned_team: {
    id: string
    code: string
    name: string
    crew_type: CrewType
    status: 'Available' | 'On assignment' | 'Off shift'
    capacity_hours_per_shift: number
    is_active: boolean
    created_at: string
  } | null
  images: Array<{
    id: string
    url: string
    storage_key: string | null
    caption: string | null
    mime_type: string | null
    width: number | null
    height: number | null
    size_bytes: number | null
    created_at: string
  }>
  status_history: Array<{
    id: string
    status: IssueStatus
    previous_status: IssueStatus | null
    note: string | null
    changed_by: {
      id: string
      email: string
      full_name: string
      role: UserRole
    } | null
    changed_at: string
  }>
  reported_at: string
  updated_at: string
  resolved_at: string | null
}

export interface ComplaintPageResponse {
  items: BackendComplaintRead[]
  total: number
  page: number
  page_size: number
  pages: number
}
