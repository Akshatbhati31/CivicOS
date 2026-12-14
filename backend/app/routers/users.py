"""User CRUD routes.

Registration creates citizens. Only administrators can create staff accounts,
change roles, deactivate accounts or list the full directory.
"""

from __future__ import annotations

import math
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app import crud
from app.db.models import User
from app.db.session import get_db
from app.schemas import UserAdminCreate, UserPage, UserRead, UserRole, UserUpdate
from app.security import CurrentUser, require_roles

router = APIRouter(prefix="/api/users", tags=["users"])
AdminUser = Annotated[User, Depends(require_roles("admin"))]


def _get_user_or_404(db: Session, user_id: UUID) -> User:
    user = crud.get_user(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="User not found."
        )
    return user


@router.get("", response_model=UserPage, summary="List users (admin)")
def list_users(
    current_user: AdminUser,
    db: Annotated[Session, Depends(get_db)],
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    search: str | None = Query(default=None, max_length=160),
    role: UserRole | None = None,
    is_active: bool | None = None,
) -> UserPage:
    del current_user
    items, total = crud.list_users(
        db,
        page=page,
        page_size=page_size,
        search=search,
        role=role,
        is_active=is_active,
    )
    return UserPage(
        items=[UserRead.model_validate(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total else 0,
    )


@router.post(
    "",
    response_model=UserRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user (admin)",
)
def create_user(
    payload: UserAdminCreate,
    current_user: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> UserRead:
    del current_user
    if crud.get_user_by_email(db, str(payload.email)) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )
    try:
        user = crud.create_user(db, payload, role=payload.role)
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        ) from error
    return UserRead.model_validate(user)


@router.get("/{user_id}", response_model=UserRead, summary="Read a user")
def get_user(
    user_id: UUID,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> UserRead:
    target = _get_user_or_404(db, user_id)
    if current_user.role != "admin" and current_user.id != target.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only read your own account.",
        )
    return UserRead.model_validate(target)


@router.patch("/{user_id}", response_model=UserRead, summary="Update a user")
def update_user(
    user_id: UUID,
    payload: UserUpdate,
    current_user: CurrentUser,
    db: Annotated[Session, Depends(get_db)],
) -> UserRead:
    target = _get_user_or_404(db, user_id)
    is_admin = current_user.role == "admin"
    if not is_admin and current_user.id != target.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only update your own account.",
        )
    if not is_admin and (payload.role is not None or payload.is_active is not None):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can change roles or account status.",
        )
    if payload.email is not None and str(payload.email).lower() != target.email.lower():
        existing = crud.get_user_by_email(db, str(payload.email))
        if existing is not None and existing.id != target.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Another account already uses this email.",
            )
    try:
        updated = crud.update_user(
            db,
            target,
            email=str(payload.email) if payload.email is not None else None,
            full_name=payload.full_name,
            password=payload.password,
            role=payload.role,
            is_active=payload.is_active,
        )
    except IntegrityError as error:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another account already uses this email.",
        ) from error
    return UserRead.model_validate(updated)


@router.delete(
    "/{user_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Deactivate a user (admin)",
)
def delete_user(
    user_id: UUID,
    current_user: AdminUser,
    db: Annotated[Session, Depends(get_db)],
) -> Response:
    target = _get_user_or_404(db, user_id)
    if target.id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Administrators cannot deactivate their own account.",
        )
    crud.update_user(db, target, is_active=False)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
