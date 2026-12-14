"""Pydantic request/response contracts for the CivicOS API.

ORM models are defined once in ``app.db.models``. These schemas only describe
HTTP payloads and use ``from_attributes`` when reading ORM objects.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field

CrewType = Literal["Roadworks", "Sanitation", "Utilities", "Electrical", "General"]
Severity = Literal["critical", "high", "medium", "low"]
IssueStatus = Literal["Reported", "Verified", "Assigned", "In Progress", "Resolved"]
IssueCategory = Literal[
    "road_damage",
    "waste_management",
    "water_leakage",
    "streetlight_failure",
    "drainage",
    "other",
]
UserRole = Literal["citizen", "operator", "admin"]
ExplanationSource = Literal["gemini", "deterministic"]
AiStatus = Literal["ok", "not_configured", "failed", "skipped"]


# ---------------------------------------------------------------------------
# Authentication and users
# ---------------------------------------------------------------------------


class UserBase(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=160)


class UserCreate(UserBase):
    password: str = Field(min_length=8, max_length=128)


class UserAdminCreate(UserCreate):
    role: UserRole = "citizen"


class UserUpdate(BaseModel):
    email: EmailStr | None = None
    full_name: str | None = Field(default=None, min_length=1, max_length=160)
    password: str | None = Field(default=None, min_length=8, max_length=128)
    role: UserRole | None = None
    is_active: bool | None = None


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str
    role: UserRole


class UserRead(UserSummary):
    is_active: bool
    created_at: datetime
    updated_at: datetime


class UserPage(BaseModel):
    items: list[UserRead]
    total: int
    page: int
    page_size: int
    pages: int


class Token(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    expires_in: int
    user: UserRead


class TokenPayload(BaseModel):
    sub: str
    email: EmailStr | None = None
    role: UserRole | None = None
    exp: int | None = None
    iat: int | None = None


# ---------------------------------------------------------------------------
# Locations, teams, complaints and allocations
# ---------------------------------------------------------------------------


class LocationBase(BaseModel):
    area: str = Field(min_length=1, max_length=120)
    address: str = Field(min_length=1, max_length=500)
    ward: str | None = Field(default=None, max_length=120)
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class LocationCreate(LocationBase):
    pass


class LocationRead(LocationBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime


class MaintenanceTeamBase(BaseModel):
    code: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=1, max_length=160)
    crew_type: CrewType
    status: Literal["Available", "On assignment", "Off shift"] = "Available"
    capacity_hours_per_shift: float = Field(default=8.0, gt=0, le=24)


class MaintenanceTeamCreate(MaintenanceTeamBase):
    pass


class MaintenanceTeamRead(MaintenanceTeamBase):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    is_active: bool
    created_at: datetime


class ComplaintImageCreate(BaseModel):
    url: str = Field(min_length=1, max_length=2048)
    storage_key: str | None = Field(default=None, max_length=512)
    caption: str | None = Field(default=None, max_length=300)
    mime_type: str | None = Field(default=None, max_length=100)
    width: int | None = Field(default=None, gt=0)
    height: int | None = Field(default=None, gt=0)
    size_bytes: int | None = Field(default=None, ge=0)


class ComplaintImageRead(ComplaintImageCreate):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime


class ComplaintStatusHistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    status: IssueStatus
    previous_status: IssueStatus | None = None
    note: str | None = None
    changed_by: UserSummary | None = None
    changed_at: datetime


class ResourceAllocationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    plan_reference: str | None = None
    team_id: UUID
    team: MaintenanceTeamRead | None = None
    scheduled_start: datetime | None = None
    scheduled_end: datetime | None = None
    estimated_cost: float
    score: int
    status: str
    reason: str | None = None
    created_at: datetime


class ComplaintCreate(BaseModel):
    title: str = Field(min_length=3, max_length=220)
    description: str = Field(min_length=10, max_length=4000)
    category: IssueCategory = "other"
    severity: Severity = "medium"
    location: LocationCreate
    estimated_cost: float = Field(default=0, ge=0)
    estimated_hours: float = Field(default=1, gt=0, le=1000)
    sla_hours: int = Field(default=48, ge=0, le=8760)
    crew_type: CrewType = "General"
    safety_risk: float = Field(default=50, ge=0, le=100)
    affected_people: int = Field(default=0, ge=0)
    priority_score: int | None = Field(default=None, ge=0, le=100)
    ai_metadata: dict[str, Any] | None = None
    images: list[ComplaintImageCreate] = Field(default_factory=list)


class ComplaintUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=3, max_length=220)
    description: str | None = Field(default=None, min_length=10, max_length=4000)
    category: IssueCategory | None = None
    severity: Severity | None = None
    status: IssueStatus | None = None
    location: LocationCreate | None = None
    estimated_cost: float | None = Field(default=None, ge=0)
    estimated_hours: float | None = Field(default=None, gt=0, le=1000)
    sla_hours: int | None = Field(default=None, ge=0, le=8760)
    crew_type: CrewType | None = None
    safety_risk: float | None = Field(default=None, ge=0, le=100)
    affected_people: int | None = Field(default=None, ge=0)
    priority_score: int | None = Field(default=None, ge=0, le=100)
    assigned_team_id: UUID | None = None
    ai_metadata: dict[str, Any] | None = None
    status_note: str | None = Field(default=None, max_length=1000)
    images: list[ComplaintImageCreate] | None = None


class ComplaintRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    reference_code: str
    title: str
    description: str
    category: IssueCategory
    severity: Severity
    status: IssueStatus
    priority_score: int
    safety_risk: float
    affected_people: int
    estimated_cost: float
    estimated_hours: float
    sla_hours: int
    crew_type: CrewType
    ai_metadata: dict[str, Any] | None = None
    reporter: UserSummary | None = None
    location: LocationRead
    assigned_team: MaintenanceTeamRead | None = None
    images: list[ComplaintImageRead] = Field(default_factory=list)
    status_history: list[ComplaintStatusHistoryRead] = Field(default_factory=list)
    allocations: list[ResourceAllocationRead] = Field(default_factory=list)
    reported_at: datetime
    updated_at: datetime
    resolved_at: datetime | None = None


class ComplaintPage(BaseModel):
    items: list[ComplaintRead]
    total: int
    page: int
    page_size: int
    pages: int


# ---------------------------------------------------------------------------
# AI analysis and optimization contracts (unchanged API shape)
# ---------------------------------------------------------------------------


class IssueAi(BaseModel):
    model_config = ConfigDict(extra="ignore")

    severityScore: float = Field(default=50, ge=0, le=100)
    confidence: float = Field(default=80, ge=0, le=100)
    classification: str = ""
    analysis: str = ""
    tags: list[str] = Field(default_factory=list)
    evidence: list[str] = Field(default_factory=list)
    predicted: bool = False


class IssueImpact(BaseModel):
    model_config = ConfigDict(extra="ignore")

    safetyRisk: float = Field(default=50, ge=0, le=100)
    affectedPeople: int = Field(default=0, ge=0)
    exposure: str = ""


class IssueEstimate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    cost: float = Field(ge=0)
    hours: float = Field(gt=0)
    crewType: CrewType
    slaHours: int = Field(default=48, ge=0)


class CandidateIssue(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str = Field(min_length=1, max_length=80)
    title: str = ""
    description: str = ""
    category: str = "other"
    severity: Severity = "medium"
    status: IssueStatus = "Reported"
    area: str = ""
    estimate: IssueEstimate
    impact: IssueImpact = Field(default_factory=IssueImpact)
    ai: IssueAi = Field(default_factory=IssueAi)
    assignedTeamId: str | None = None


class OptimizerWeights(BaseModel):
    model_config = ConfigDict(extra="ignore")

    safety: float = Field(default=40, ge=0)
    severity: float = Field(default=35, ge=0)
    population: float = Field(default=25, ge=0)


class OptimizerConfig(BaseModel):
    model_config = ConfigDict(extra="ignore")

    budget: float = Field(default=5_000_000, gt=0)
    teams: int = Field(default=6, ge=1, le=32)
    hoursPerTeam: float = Field(default=32, gt=0)
    weights: OptimizerWeights = Field(default_factory=OptimizerWeights)


class TeamRoster(BaseModel):
    model_config = ConfigDict(extra="ignore")

    id: str
    name: str = ""
    crewType: CrewType
    status: Literal["Available", "On assignment", "Off shift"] = "Available"


class OptimizerRequest(BaseModel):
    model_config = ConfigDict(extra="ignore")

    issues: list[CandidateIssue] = Field(min_length=0, max_length=500)
    config: OptimizerConfig = Field(default_factory=OptimizerConfig)
    availableTeams: list[TeamRoster] | None = None
    explainWithGemini: bool = True


class AllocationOut(BaseModel):
    issueId: str
    teamId: str
    order: int
    startHour: float
    endHour: float
    score: int
    cost: float
    reason: str


class DeferredIssueOut(BaseModel):
    issueId: str
    score: int
    reason: Literal["Budget limit", "Crew hours", "Lower priority"]
    detail: str


class OptimizerMetricsOut(BaseModel):
    costUsed: float
    hoursUsed: float
    issuesAddressed: int
    criticalResolved: int
    highResolved: int
    impactScore: int
    peopleProtected: int
    avgPriority: int


class OptimizerDiagnosticsOut(BaseModel):
    budgetUtilization: int
    laborUtilization: int
    objectiveValue: int
    searchSpace: str
    solveMs: int
    solverStatus: str
    cpSatWorkers: int
    horizonHours: float


class ConstraintCheckOut(BaseModel):
    name: str
    detail: str
    passed: bool


class PlanAiExplanationOut(BaseModel):
    source: Literal["gemini"]
    model: str
    summary: str
    rationale: list[str]
    tradeoffs: list[str]
    caveats: list[str]


class OptimizerResponse(BaseModel):
    generatedAt: str
    config: OptimizerConfig
    optimizer: Literal["ortools-cp-sat"] = "ortools-cp-sat"
    selected: list[AllocationOut]
    deferred: list[DeferredIssueOut]
    metrics: OptimizerMetricsOut
    currentMetrics: OptimizerMetricsOut
    explanation: list[str]
    explanationSource: ExplanationSource = "deterministic"
    aiExplanation: PlanAiExplanationOut | None = None
    aiStatus: AiStatus = "not_configured"
    diagnostics: OptimizerDiagnosticsOut
    constraintChecks: list[ConstraintCheckOut]


class AnalyzeResponse(BaseModel):
    category: IssueCategory
    severity: Severity
    confidence: int = Field(ge=0, le=100)
    summary: str
    signals: list[str]
    suggested_crew: CrewType
    safety_risk: int = Field(ge=0, le=100)
    source: Literal["gemini", "demo-rules"]
    model: str | None = None
    notice: str


class IntegrationStatusOut(BaseModel):
    gemini: dict[str, object]
    database: dict[str, object]
    auth: dict[str, object]
    optimizer: dict[str, object]


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    service: str
    version: str
    demoMode: bool
    optimizer: str
    ai: dict[str, object]
    database: dict[str, object]
    auth: dict[str, object]
    timestamp: str
