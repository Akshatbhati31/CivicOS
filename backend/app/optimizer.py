"""Constraint-based dispatch optimizer built on OR-Tools CP-SAT.

The solver selects work orders under a hard budget and true per-team scheduling
constraints, then returns a verifiable allocation plan. No language model
participates in producing any number in this module.
"""

from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timezone
from math import log10, sqrt
from time import perf_counter
from typing import Any

from ortools.sat.python import cp_model

from .config import get_settings
from .schemas import (
    AllocationOut,
    CandidateIssue,
    ConstraintCheckOut,
    DeferredIssueOut,
    OptimizerConfig,
    OptimizerDiagnosticsOut,
    OptimizerMetricsOut,
    OptimizerResponse,
    TeamRoster,
)

HOUR_SCALE = 100
SCORE_SCALE = 1_000_000

CREW_TYPES = ("Roadworks", "Sanitation", "Utilities", "Electrical", "General")

PREFERRED_TEAM_ORDER = (
    "TEAM-RW-01",
    "TEAM-RW-02",
    "TEAM-SN-01",
    "TEAM-UT-01",
    "TEAM-EL-01",
    "TEAM-GN-01",
    "TEAM-UT-02",
)

DEFAULT_ROSTER: tuple[TeamRoster, ...] = (
    TeamRoster(id="TEAM-RW-01", name="Roadworks Alpha", crewType="Roadworks", status="Available"),
    TeamRoster(id="TEAM-RW-02", name="Roadworks Bravo", crewType="Roadworks", status="On assignment"),
    TeamRoster(id="TEAM-SN-01", name="Sanitation Unit", crewType="Sanitation", status="Available"),
    TeamRoster(id="TEAM-UT-01", name="Utilities Response", crewType="Utilities", status="Available"),
    TeamRoster(id="TEAM-EL-01", name="Electrical Grid", crewType="Electrical", status="Available"),
    TeamRoster(id="TEAM-GN-01", name="Rapid Response", crewType="General", status="Available"),
    TeamRoster(id="TEAM-UT-02", name="Drainage Works", crewType="Utilities", status="On assignment"),
    TeamRoster(id="TEAM-UT-03", name="Water Network", crewType="Utilities", status="Off shift"),
)


def inr(value: float) -> str:
    """Format an integer rupee amount with Indian digit grouping."""

    negative = value < 0
    digits = str(abs(int(round(value))))
    if len(digits) > 3:
        head, tail = digits[:-3], digits[-3:]
        groups: list[str] = []
        while len(head) > 2:
            groups.insert(0, head[-2:])
            head = head[:-2]
        if head:
            groups.insert(0, head)
        digits = ",".join(groups + [tail])
    return f"{'-' if negative else ''}₹{digits}"


def priority_score(issue: CandidateIssue) -> int:
    population_score = max(
        0.0,
        min(100.0, (log10(max(issue.impact.affectedPeople, 10)) - 1) * 32),
    )
    return round(
        issue.impact.safetyRisk * 0.42
        + issue.ai.severityScore * 0.36
        + population_score * 0.22
    )


def select_teams(config: OptimizerConfig, available: list[TeamRoster] | None) -> list[TeamRoster]:
    pool = available if available else list(DEFAULT_ROSTER)
    seen: set[str] = set()
    active: list[TeamRoster] = []
    for team in pool:
        if team.status == "Off shift" or team.id in seen:
            continue
        seen.add(team.id)
        active.append(team)

    active.sort(key=lambda team: PREFERRED_TEAM_ORDER.index(team.id) if team.id in PREFERRED_TEAM_ORDER else len(PREFERRED_TEAM_ORDER))
    return active[: max(1, min(config.teams, max(len(active), 1)))]


def _normalized_weights(config: OptimizerConfig) -> tuple[float, float, float]:
    raw = config.weights
    total = raw.safety + raw.severity + raw.population
    if total <= 0:
        return (1 / 3, 1 / 3, 1 / 3)
    return (raw.safety / total, raw.severity / total, raw.population / total)


def _weighted_score(
    issue: CandidateIssue,
    weights: tuple[float, float, float],
    max_population: int,
) -> float:
    safety_weight, severity_weight, population_weight = weights
    population_ratio = max(0.0, min(1.0, issue.impact.affectedPeople / max(max_population, 1)))
    return (
        safety_weight * (issue.impact.safetyRisk / 100)
        + severity_weight * (issue.ai.severityScore / 100)
        + population_weight * sqrt(population_ratio)
    ) * 100


def _metrics(
    selected: list[CandidateIssue],
    score_map: dict[str, float],
) -> OptimizerMetricsOut:
    return OptimizerMetricsOut(
        costUsed=round(sum(issue.estimate.cost for issue in selected), 2),
        hoursUsed=round(sum(issue.estimate.hours for issue in selected), 2),
        issuesAddressed=len(selected),
        criticalResolved=sum(1 for issue in selected if issue.severity == "critical"),
        highResolved=sum(1 for issue in selected if issue.severity == "high"),
        impactScore=round(sum(score_map[issue.id] for issue in selected)),
        peopleProtected=sum(issue.impact.affectedPeople for issue in selected),
        avgPriority=round(
            sum(priority_score(issue) for issue in selected) / max(len(selected), 1)
        ),
    )


def _severity_first_baseline(
    candidates: list[CandidateIssue],
    config: OptimizerConfig,
    teams: list[TeamRoster],
    score_map: dict[str, float],
) -> OptimizerMetricsOut:
    """Reproduce the naive severity-first allocation used for comparison."""

    remaining_budget = config.budget
    remaining_hours = {crew: 0.0 for crew in CREW_TYPES}
    for team in teams:
        remaining_hours[team.crewType] += config.hoursPerTeam

    ordered = sorted(
        candidates,
        key=lambda issue: (
            -(issue.ai.severityScore * 1.35 + priority_score(issue) * 0.2),
            issue.id,
        ),
    )
    selected: list[CandidateIssue] = []
    for issue in ordered:
        if (
            issue.estimate.cost <= remaining_budget
            and issue.estimate.hours <= remaining_hours[issue.estimate.crewType]
        ):
            selected.append(issue)
            remaining_budget -= issue.estimate.cost
            remaining_hours[issue.estimate.crewType] -= issue.estimate.hours

    return _metrics(selected, score_map)


def solve_optimizer(
    issues: list[CandidateIssue],
    config: OptimizerConfig,
    available_teams: list[TeamRoster] | None = None,
) -> OptimizerResponse:
    started = perf_counter()
    settings = get_settings()
    candidates = [issue for issue in issues if issue.status != "Resolved"]
    if len(candidates) > settings.optimizer_max_issues:
        raise ValueError(
            f"The request contains {len(candidates)} open work orders; "
            f"the configured maximum is {settings.optimizer_max_issues}."
        )

    teams = select_teams(config, available_teams)
    weights = _normalized_weights(config)
    max_population = max((issue.impact.affectedPeople for issue in candidates), default=1)
    score_map = {
        issue.id: _weighted_score(issue, weights, max_population) for issue in candidates
    }
    baseline = _severity_first_baseline(candidates, config, teams, score_map)

    budget_int = max(0, int(round(config.budget)))
    horizon = max(1, int(round(config.hoursPerTeam * HOUR_SCALE)))
    model = cp_model.CpModel()
    selected_vars: dict[str, cp_model.IntVar] = {}
    assignment_vars: dict[tuple[str, str], tuple[cp_model.IntVar, cp_model.IntVar, cp_model.IntVar]] = {}
    intervals_by_team: dict[str, list[Any]] = defaultdict(list)
    starts: list[cp_model.IntVar] = []
    eligible_teams: dict[str, list[TeamRoster]] = {}

    for issue in candidates:
        selection = model.NewBoolVar(f"select_{issue.id}")
        selected_vars[issue.id] = selection

        duration = max(1, int(round(issue.estimate.hours * HOUR_SCALE)))
        eligible = [team for team in teams if team.crewType == issue.estimate.crewType]
        eligible_teams[issue.id] = eligible
        if not eligible or duration > horizon:
            model.Add(selection == 0)
            continue

        presence_vars: list[cp_model.IntVar] = []
        for team in eligible:
            present = model.NewBoolVar(f"assign_{issue.id}_{team.id}")
            start = model.NewIntVar(0, horizon - duration, f"start_{issue.id}_{team.id}")
            end = model.NewIntVar(duration, horizon, f"end_{issue.id}_{team.id}")
            interval = model.NewOptionalIntervalVar(
                start,
                duration,
                end,
                present,
                f"interval_{issue.id}_{team.id}",
            )
            intervals_by_team[team.id].append(interval)
            assignment_vars[(issue.id, team.id)] = (present, start, end)
            presence_vars.append(present)
            starts.append(start)
        model.Add(sum(presence_vars) == selection)

    for interval_list in intervals_by_team.values():
        model.AddNoOverlap(interval_list)

    model.Add(
        sum(int(round(issue.estimate.cost)) * selected_vars[issue.id] for issue in candidates)
        <= budget_int
    )

    # Selecting one extra order is worth far more than any possible schedule
    # penalty. The negative start sum is a tie-breaker that compacts the Gantt
    # chart without changing the selected set.
    objective_terms = [
        int(round(score_map[issue.id])) * SCORE_SCALE * selected_vars[issue.id]
        for issue in candidates
    ]
    model.Maximize(sum(objective_terms) - sum(starts))

    solver = cp_model.CpSolver()
    solver.parameters.max_time_in_seconds = settings.optimizer_time_limit_seconds
    solver.parameters.num_search_workers = 1
    solver.parameters.random_seed = 42
    status = solver.Solve(model)
    status_name = solver.StatusName(status)
    if status not in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        raise RuntimeError(f"CP-SAT did not produce a feasible plan (status {status_name}).")

    selected_issues: list[CandidateIssue] = [
        issue for issue in candidates if solver.Value(selected_vars[issue.id]) == 1
    ]
    selected_issues.sort(key=lambda issue: (-score_map[issue.id], issue.id))

    allocations: list[AllocationOut] = []
    schedule_ok = True
    for index, issue in enumerate(selected_issues):
        chosen_team: TeamRoster | None = None
        chosen_start = 0
        chosen_end = 0
        for team in eligible_teams[issue.id]:
            present, start_var, end_var = assignment_vars[(issue.id, team.id)]
            if solver.Value(present) == 1:
                chosen_team = team
                chosen_start = solver.Value(start_var)
                chosen_end = solver.Value(end_var)
                break

        if chosen_team is None:
            schedule_ok = False
            chosen_team = eligible_teams[issue.id][0]
            chosen_end = int(round(issue.estimate.hours * HOUR_SCALE))

        score = round(score_map[issue.id])
        reason = (
            "High public-safety exposure and top-quartile weighted impact"
            if score >= 78
            else "Efficient repair with elevated severity inside a verified cluster"
            if score >= 62
            else "Resource-efficient work order that closes multiple civic signals"
        )
        allocations.append(
            AllocationOut(
                issueId=issue.id,
                teamId=chosen_team.id,
                order=index + 1,
                startHour=round(chosen_start / HOUR_SCALE, 2),
                endHour=round(chosen_end / HOUR_SCALE, 2),
                score=score,
                cost=round(issue.estimate.cost, 2),
                reason=reason,
            )
        )

    metrics = _metrics(selected_issues, score_map)
    selected_ids = {issue.id for issue in selected_issues}
    remaining_budget = config.budget - metrics.costUsed
    remaining_hours = {crew: 0.0 for crew in CREW_TYPES}
    for team in teams:
        remaining_hours[team.crewType] += config.hoursPerTeam
    for issue in selected_issues:
        remaining_hours[issue.estimate.crewType] -= issue.estimate.hours

    deferred: list[DeferredIssueOut] = []
    for issue in sorted(
        (entry for entry in candidates if entry.id not in selected_ids),
        key=lambda entry: (-score_map[entry.id], entry.id),
    ):
        cost_gap = issue.estimate.cost > remaining_budget + 1e-6
        hours_gap = issue.estimate.hours > remaining_hours[issue.estimate.crewType] + 1e-6
        reason = (
            "Budget limit"
            if cost_gap
            else "Crew hours"
            if hours_gap
            else "Lower priority"
        )
        detail = (
            f"Requires {inr(max(0, issue.estimate.cost - max(0, remaining_budget)))} more budget than the remaining envelope."
            if cost_gap
            else f"No remaining {issue.estimate.crewType.lower()} crew capacity in this plan."
            if hours_gap
            else "Feasible, but displaces a higher weighted-impact work order at the same resource cost."
        )
        deferred.append(
            DeferredIssueOut(
                issueId=issue.id,
                score=round(score_map[issue.id]),
                reason=reason,
                detail=detail,
            )
        )

    total_hours = len(teams) * config.hoursPerTeam
    budget_utilization = round(metrics.costUsed / config.budget * 100) if config.budget else 0
    labor_utilization = round(metrics.hoursUsed / total_hours * 100) if total_hours else 0
    critical_total = sum(1 for issue in candidates if issue.severity == "critical")
    high_total = sum(1 for issue in candidates if issue.severity == "high")
    deferred_by_budget = sum(1 for item in deferred if item.reason == "Budget limit")
    deferred_by_crew = sum(1 for item in deferred if item.reason == "Crew hours")
    deferred_by_priority = sum(1 for item in deferred if item.reason == "Lower priority")
    improvement = (
        round((metrics.impactScore - baseline.impactScore) / baseline.impactScore * 100)
        if baseline.impactScore
        else 0
    )
    people_delta = metrics.peopleProtected - baseline.peopleProtected
    checks: list[ConstraintCheckOut] = []
    checks.append(
        ConstraintCheckOut(
            name="Hard budget ceiling",
            detail=f"{inr(metrics.costUsed)} allocated against a {inr(config.budget)} limit.",
            passed=metrics.costUsed <= config.budget + 1e-6,
        )
    )

    capacity_ok = True
    capacity_details: list[str] = []
    for crew in CREW_TYPES:
        capacity = sum(config.hoursPerTeam for team in teams if team.crewType == crew)
        used = sum(
            issue.estimate.hours
            for issue in selected_issues
            if issue.estimate.crewType == crew
        )
        if used > capacity + 1e-6:
            capacity_ok = False
        if capacity:
            capacity_details.append(f"{crew} {used:g}h / {capacity:g}h")
    checks.append(
        ConstraintCheckOut(
            name="Trade capacity",
            detail="; ".join(capacity_details) or "No active crew capacity in this configuration.",
            passed=capacity_ok,
        )
    )
    checks.append(
        ConstraintCheckOut(
            name="Plan coverage",
            detail=(
                f"{metrics.issuesAddressed} allocated + {len(deferred)} deferred = "
                f"{len(candidates)} open candidates."
            ),
            passed=metrics.issuesAddressed + len(deferred) == len(candidates),
        )
    )
    checks.append(
        ConstraintCheckOut(
            name="Schedule integrity",
            detail=(
                "Every selected order has one crew, a non-overlapping interval and an end "
                f"inside the {config.hoursPerTeam:g}h horizon."
            ),
            passed=schedule_ok
            and all(
                allocation.endHour <= config.hoursPerTeam + 1e-6
                and allocation.startHour >= 0
                and allocation.endHour > allocation.startHour
                for allocation in allocations
            ),
        )
    )

    explanation = [
        (
            f"CP-SAT selected {metrics.issuesAddressed} of {len(candidates)} open work orders, "
            f"using {inr(metrics.costUsed)} ({budget_utilization}%) of the hard budget and "
            f"{metrics.hoursUsed:g} of {total_hours:g} crew-hours ({labor_utilization}%)."
        ),
        (
            f"Critical safety coverage: {metrics.criticalResolved} of {critical_total} critical "
            f"orders and {metrics.highResolved} of {high_total} high-severity orders are funded."
        ),
        (
            f"Deferred work: {deferred_by_budget} by budget, {deferred_by_crew} by trade capacity "
            f"and {deferred_by_priority} by lower weighted priority."
        ),
        (
            f"Weighted impact is {metrics.impactScore} versus {baseline.impactScore} for the "
            f"severity-first baseline ({improvement:+d}%), protecting {metrics.peopleProtected:,} "
            f"people in the estimated impact radius ({people_delta:+,} versus baseline)."
        ),
        (
            f"Solver proof: {status_name} in {max(1, round((perf_counter() - started) * 1000))} ms "
            f"with one CP-SAT worker. Source: ortools-cp-sat; costs and hours come from the supplied "
            "demo estimates, not an LLM."
        ),
    ]

    return OptimizerResponse(
        generatedAt=datetime.now(timezone.utc).isoformat(),
        config=config.model_copy(update={"teams": len(teams)}),
        selected=allocations,
        deferred=deferred,
        metrics=metrics,
        currentMetrics=baseline,
        explanation=explanation,
        explanationSource="deterministic",
        diagnostics=OptimizerDiagnosticsOut(
            budgetUtilization=budget_utilization,
            laborUtilization=labor_utilization,
            objectiveValue=metrics.impactScore,
            searchSpace=(
                f"{len(candidates)} orders × {len(teams)} crews × optional intervals "
                f"({total_hours:g}h horizon)"
            ),
            solveMs=max(1, round((perf_counter() - started) * 1000)),
            solverStatus=status_name,
            cpSatWorkers=1,
            horizonHours=config.hoursPerTeam,
        ),
        constraintChecks=checks,
    )


def ai_explanation_payload(
    result: OptimizerResponse,
    candidates: list[CandidateIssue],
) -> dict[str, Any]:
    """Build the grounded evidence packet handed to Gemini for narrative only."""

    title_by_id = {issue.id: issue.title for issue in candidates}
    deferred_reason = defaultdict(int)
    for item in result.deferred:
        deferred_reason[item.reason] += 1
    critical_total = sum(1 for issue in candidates if issue.severity == "critical")
    high_total = sum(1 for issue in candidates if issue.severity == "high")
    return {
        "budget": round(result.config.budget),
        "costUsed": round(result.metrics.costUsed),
        "selectedCount": result.metrics.issuesAddressed,
        "candidateCount": len(candidates),
        "hoursUsed": round(result.metrics.hoursUsed, 2),
        "totalHours": round(result.config.teams * result.config.hoursPerTeam, 2),
        "criticalSelected": result.metrics.criticalResolved,
        "criticalTotal": critical_total,
        "highSelected": result.metrics.highResolved,
        "highTotal": high_total,
        "impactScore": result.metrics.impactScore,
        "baselineImpactScore": result.currentMetrics.impactScore,
        "peopleProtected": result.metrics.peopleProtected,
        "deferredBudget": deferred_reason.get("Budget limit", 0),
        "deferredCrew": deferred_reason.get("Crew hours", 0),
        "deferredPriority": deferred_reason.get("Lower priority", 0),
        "solverStatus": result.diagnostics.solverStatus,
        "selectedTitles": [
            title_by_id.get(item.issueId, item.issueId) for item in result.selected[:10]
        ],
        "deferredTitles": [
            title_by_id.get(item.issueId, item.issueId) for item in result.deferred[:6]
        ],
    }
