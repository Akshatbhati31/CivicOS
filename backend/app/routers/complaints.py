"""Civic complaint CRUD routes.

Citizens can create, read and edit their own reports while the report is still
open. Operators and administrators can triage, assign crews, change status and
view the full register. Every status change is written to the audit history.
"""

from __future__ import annotations

import math
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud
from app.db.models import CivicComplaint, User
from app.db.session import get_db
from app.schemas import (
    ComplaintCreate,
    ComplaintPage,
    ComplaintRead,
    ComplaintUpdate,
    IssueCategory,
    IssueStatus,
    Severity,
)
from app.security import CurrentUser, require_roles

router = APIRouter(prefix="/api/complaints", tags=["complaints"])
AdminUser = Annotated[User, Depends(require_roles("admin"))]
MANAGER_ROLES = {"operator", "admin"}
MANAGER_ONLY_FIELDS = {"status", "assigned_team_id", "priority_score", "ai_metadata"}


def _get_complaint_or_404(
    db: Session, identifier: str | UUID, current_user: User
) -> CivicComplaint:
    complaint = crud.get_complaint(db, identifier)
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found."
        )
    if (
        current_user.role not in MANAGER_ROLES
        and complaint.reporter_id != current_user.id
    ):
        # Do not reveal that another citizen's complaint exists.
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found."
        )
    return complaint


@router.post(
    "",
    response_model=ComplaintRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a civic complaint",
)
def create_complaint(
    payload: ComplaintCreate,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> ComplaintRead:
    try:
        complaint = crud.create_complaint(db, payload, reporter=current_user)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Could not allocate a unique complaint reference. Please retry.",
        ) from error
    return ComplaintRead.model_validate(complaint)


@router.get("", response_model=ComplaintPage, summary="List civic complaints")
def list_complaints(
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=200),
    issue_status: IssueStatus | None = Query(default=None, alias="status"),
    severity: Severity | None = None,
    category: IssueCategory | None = None,
    area: str | None = Query(default=None, max_length=120),
    assigned_team_id: UUID | None = None,
    reporter_id: UUID | None = None,
    sort_by: Literal["reported_at", "updated_at", "priority", "severity"] = "reported_at",
    sort_direction: Literal["asc", "desc"] = "desc",
) -> ComplaintPage:
    effective_reporter = reporter_id
    if current_user.role not in MANAGER_ROLES:
        effective_reporter = current_user.id

    items, total = crud.list_complaints(
        db,
        page=page,
        page_size=page_size,
        search=search,
        status=issue_status,
        severity=severity,
        category=category,
        area=area,
        assigned_team_id=assigned_team_id,
        reporter_id=effective_reporter,
        sort_by=sort_by,
        sort_direction=sort_direction,
    )
    return ComplaintPage(
        items=[ComplaintRead.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total else 0,
    )


@router.get(
    "/{identifier}",
    response_model=ComplaintRead,
    summary="Read a complaint by UUID or CIV reference code",
)
def get_complaint(
    identifier: str,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> ComplaintRead:
    complaint = _get_complaint_or_404(db, identifier, current_user)
    return ComplaintRead.model_validate(complaint)


@router.patch(
    "/{identifier}",
    response_model=ComplaintRead,
    summary="Update a complaint",
)
def update_complaint(
    identifier: str,
    payload: ComplaintUpdate,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> ComplaintRead:
    complaint = _get_complaint_or_404(db, identifier, current_user)
    is_manager = current_user.role in MANAGER_ROLES
    if not is_manager:
        if complaint.status not in ("Reported", "Verified"):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="This complaint is already in field workflow and can no longer be edited by the reporter.",
            )
        if MANAGER_ONLY_FIELDS.intersection(payload.model_fields_set):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only operators and administrators can change status, crew assignment or priority.",
            )

    if (
        "assigned_team_id" in payload.model_fields_set
        and payload.assigned_team_id is not None
    ):
        if crud.available_team(db, payload.assigned_team_id) is None:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail="The selected maintenance team does not exist or is inactive.",
            )

    try:
        updated = crud.update_complaint(
            db, complaint, payload, actor=current_user
        )
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="The complaint update conflicts with an existing record.",
        ) from error
    return ComplaintRead.model_validate(updated)


@router.delete(
    "/{identifier}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a complaint (admin)",
)
def delete_complaint(
    identifier: str,
    current_user: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    complaint = crud.get_complaint(db, identifier)
    if complaint is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Complaint not found."
        )
    del current_user
    crud.delete_complaint(db, complaint)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
