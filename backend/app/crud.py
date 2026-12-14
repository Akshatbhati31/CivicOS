"""Database operations shared by the API routers."""

from __future__ import annotations

import math
import secrets
from datetime import datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.db.models import (
    CivicComplaint,
    ComplaintImage,
    ComplaintStatusHistory,
    Location,
    MaintenanceTeam,
    ResourceAllocation,
    User,
    utcnow,
)
from app.schemas import ComplaintCreate, ComplaintUpdate, UserCreate
from app.security import hash_password, verify_password

OPEN_STATUSES = ("Reported", "Verified", "Assigned", "In Progress")
SEVERITY_WEIGHT = {"critical": 100, "high": 78, "medium": 52, "low": 26}


# ---------------------------------------------------------------------------
# Users
# ---------------------------------------------------------------------------


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(func.lower(User.email) == email.lower()))


def get_user(db: Session, user_id: UUID) -> User | None:
    return db.get(User, user_id)


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    user = get_user_by_email(db, email)
    if user is None or not user.is_active:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    return user


def create_user(
    db: Session,
    payload: UserCreate,
    *,
    role: str = "citizen",
    is_active: bool = True,
) -> User:
    user = User(
        email=str(payload.email).lower(),
        full_name=payload.full_name.strip(),
        hashed_password=hash_password(payload.password),
        role=role,
        is_active=is_active,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def list_users(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None = None,
    role: str | None = None,
    is_active: bool | None = None,
) -> tuple[list[User], int]:
    conditions = []
    if search:
        pattern = f"%{search.strip()}%"
        conditions.append(
            or_(User.email.ilike(pattern), User.full_name.ilike(pattern))
        )
    if role:
        conditions.append(User.role == role)
    if is_active is not None:
        conditions.append(User.is_active == is_active)

    total = db.scalar(select(func.count()).select_from(User).where(*conditions)) or 0
    statement = (
        select(User)
        .where(*conditions)
        .order_by(User.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(db.scalars(statement).all()), int(total)


def update_user(
    db: Session,
    user: User,
    *,
    email: str | None = None,
    full_name: str | None = None,
    password: str | None = None,
    role: str | None = None,
    is_active: bool | None = None,
) -> User:
    if email is not None:
        user.email = email.lower()
    if full_name is not None:
        user.full_name = full_name.strip()
    if password is not None:
        user.hashed_password = hash_password(password)
    if role is not None:
        user.role = role
    if is_active is not None:
        user.is_active = is_active
    db.commit()
    db.refresh(user)
    return user


# ---------------------------------------------------------------------------
# Complaints
# ---------------------------------------------------------------------------


def _complaint_load_options() -> tuple[Any, ...]:
    return (
        selectinload(CivicComplaint.location),
        selectinload(CivicComplaint.reporter),
        selectinload(CivicComplaint.assigned_team),
        selectinload(CivicComplaint.images),
        selectinload(CivicComplaint.status_history).selectinload(
            ComplaintStatusHistory.changed_by
        ),
        selectinload(CivicComplaint.allocations).selectinload(
            ResourceAllocation.team
        ),
    )


def _generate_reference_code(db: Session) -> str:
    for _ in range(20):
        code = f"CIV-{secrets.randbelow(900000) + 100000}"
        exists = db.scalar(
            select(CivicComplaint.id).where(
                CivicComplaint.reference_code == code
            )
        )
        if exists is None:
            return code
    raise RuntimeError("Could not allocate a unique complaint reference code.")


def _priority_score(
    *, safety_risk: float, severity: str, affected_people: int
) -> int:
    population = max(
        0.0,
        min(100.0, (math.log10(max(affected_people, 10)) - 1) * 32),
    )
    score = (
        safety_risk * 0.52
        + SEVERITY_WEIGHT.get(severity, 50) * 0.30
        + population * 0.18
    )
    return max(0, min(100, round(score)))


def create_complaint(
    db: Session,
    payload: ComplaintCreate,
    *,
    reporter: User,
) -> CivicComplaint:
    location = Location(
        **payload.location.model_dump(),
    )
    priority = (
        payload.priority_score
        if payload.priority_score is not None
        else _priority_score(
            safety_risk=payload.safety_risk,
            severity=payload.severity,
            affected_people=payload.affected_people,
        )
    )
    complaint = CivicComplaint(
        reference_code=_generate_reference_code(db),
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        severity=payload.severity,
        status="Reported",
        priority_score=priority,
        safety_risk=payload.safety_risk,
        affected_people=payload.affected_people,
        estimated_cost=payload.estimated_cost,
        estimated_hours=payload.estimated_hours,
        sla_hours=payload.sla_hours,
        crew_type=payload.crew_type,
        ai_metadata=payload.ai_metadata,
        reporter_id=reporter.id,
        location=location,
        images=[
            ComplaintImage(**image.model_dump()) for image in payload.images
        ],
    )
    complaint.status_history.append(
        ComplaintStatusHistory(
            status="Reported",
            previous_status=None,
            note="Complaint created through the CivicOS API.",
            changed_by_id=reporter.id,
        )
    )
    db.add(complaint)
    db.commit()
    db.refresh(complaint)
    return get_complaint(db, complaint.id) or complaint


def resolve_complaint(
    db: Session, identifier: UUID | str
) -> CivicComplaint | None:
    if isinstance(identifier, UUID):
        return db.get(CivicComplaint, identifier)
    text = str(identifier).strip()
    try:
        return db.get(CivicComplaint, UUID(text))
    except ValueError:
        return db.scalar(
            select(CivicComplaint).where(
                CivicComplaint.reference_code == text.upper()
            )
        )


def get_complaint(db: Session, identifier: UUID | str) -> CivicComplaint | None:
    complaint = resolve_complaint(db, identifier)
    if complaint is None:
        return None
    statement = (
        select(CivicComplaint)
        .options(*_complaint_load_options())
        .where(CivicComplaint.id == complaint.id)
    )
    return db.scalar(statement)


def _apply_complaint_filters(
    statement: Select[tuple[CivicComplaint]],
    *,
    search: str | None,
    status: str | None,
    severity: str | None,
    category: str | None,
    area: str | None,
    assigned_team_id: UUID | None,
    reporter_id: UUID | None,
) -> tuple[Select[tuple[CivicComplaint]], list[Any]]:
    conditions: list[Any] = []
    if search:
        pattern = f"%{search.strip()}%"
        conditions.append(
            or_(
                CivicComplaint.reference_code.ilike(pattern),
                CivicComplaint.title.ilike(pattern),
                CivicComplaint.description.ilike(pattern),
                Location.address.ilike(pattern),
                Location.area.ilike(pattern),
            )
        )
    if status:
        conditions.append(CivicComplaint.status == status)
    if severity:
        conditions.append(CivicComplaint.severity == severity)
    if category:
        conditions.append(CivicComplaint.category == category)
    if area:
        conditions.append(Location.area.ilike(f"%{area.strip()}%"))
    if assigned_team_id:
        conditions.append(CivicComplaint.assigned_team_id == assigned_team_id)
    if reporter_id:
        conditions.append(CivicComplaint.reporter_id == reporter_id)
    statement = statement.where(*conditions)
    return statement, conditions


def list_complaints(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None = None,
    status: str | None = None,
    severity: str | None = None,
    category: str | None = None,
    area: str | None = None,
    assigned_team_id: UUID | None = None,
    reporter_id: UUID | None = None,
    sort_by: str = "reported_at",
    sort_direction: str = "desc",
) -> tuple[list[CivicComplaint], int]:
    base = select(CivicComplaint).join(Location)
    base, conditions = _apply_complaint_filters(
        base,
        search=search,
        status=status,
        severity=severity,
        category=category,
        area=area,
        assigned_team_id=assigned_team_id,
        reporter_id=reporter_id,
    )
    sort_columns = {
        "reported_at": CivicComplaint.reported_at,
        "updated_at": CivicComplaint.updated_at,
        "priority": CivicComplaint.priority_score,
        "severity": CivicComplaint.severity,
    }
    order_column = sort_columns.get(sort_by, CivicComplaint.reported_at)
    order_clause = order_column.asc() if sort_direction == "asc" else order_column.desc()

    count_statement = (
        select(func.count())
        .select_from(CivicComplaint)
        .join(Location)
        .where(*conditions)
    )
    total = db.scalar(count_statement) or 0
    statement = (
        base.options(*_complaint_load_options())
        .order_by(order_clause, CivicComplaint.reported_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return list(db.scalars(statement).unique().all()), int(total)


def update_complaint(
    db: Session,
    complaint: CivicComplaint,
    payload: ComplaintUpdate,
    *,
    actor: User,
) -> CivicComplaint:
    data = payload.model_dump(exclude_unset=True)
    location_data = data.pop("location", None)
    images_data = data.pop("images", None)
    status_note = data.pop("status_note", None)
    assigned_team_marker = object()
    assigned_team_id = data.pop("assigned_team_id", assigned_team_marker)
    requested_status = data.pop("status", None)

    for field, value in data.items():
        setattr(complaint, field, value)

    if location_data:
        for field, value in location_data.items():
            setattr(complaint.location, field, value)

    if images_data:
        for image in images_data:
            complaint.images.append(ComplaintImage(**image))

    previous_status = complaint.status
    if requested_status is not None and requested_status != complaint.status:
        complaint.status = requested_status
        if requested_status == "Resolved":
            complaint.resolved_at = utcnow()
        elif complaint.resolved_at is not None:
            complaint.resolved_at = None
        complaint.status_history.append(
            ComplaintStatusHistory(
                status=requested_status,
                previous_status=previous_status,
                note=status_note or f"Status changed from {previous_status}.",
                changed_by_id=actor.id,
            )
        )
        previous_status = requested_status

    if assigned_team_id is not assigned_team_marker:
        complaint.assigned_team_id = assigned_team_id
        if (
            assigned_team_id is not None
            and requested_status is None
            and complaint.status in ("Reported", "Verified")
        ):
            complaint.status = "Assigned"
            complaint.status_history.append(
                ComplaintStatusHistory(
                    status="Assigned",
                    previous_status=previous_status,
                    note=status_note or "Maintenance team assigned.",
                    changed_by_id=actor.id,
                )
            )
        elif assigned_team_id is None and complaint.status == "Assigned" and requested_status is None:
            complaint.assigned_team_id = None
            complaint.status = "Verified"
            complaint.status_history.append(
                ComplaintStatusHistory(
                    status="Verified",
                    previous_status=previous_status,
                    note=status_note or "Crew assignment cleared.",
                    changed_by_id=actor.id,
                )
            )

    complaint.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(complaint)
    return get_complaint(db, complaint.id) or complaint


def delete_complaint(db: Session, complaint: CivicComplaint) -> None:
    db.delete(complaint)
    db.commit()


def available_team(db: Session, team_id: UUID) -> MaintenanceTeam | None:
    team = db.get(MaintenanceTeam, team_id)
    if team is None or not team.is_active:
        return None
    return team
