"""SQLAlchemy models for CivicOS.

There is exactly one database model per domain table. Pydantic request and
response contracts live in ``app.schemas`` and never define a second ORM model.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    JSON,
    BigInteger,
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .session import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (Index("ix_users_role_active", "role", "is_active"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(
        String(320), nullable=False, unique=True, index=True
    )
    full_name: Mapped[str] = mapped_column(String(160), nullable=False)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False, default="citizen")
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        onupdate=utcnow,
        server_default=func.now(),
    )

    complaints: Mapped[list["CivicComplaint"]] = relationship(
        back_populates="reporter",
        foreign_keys="CivicComplaint.reporter_id",
    )
    status_changes: Mapped[list["ComplaintStatusHistory"]] = relationship(
        back_populates="changed_by",
        foreign_keys="ComplaintStatusHistory.changed_by_id",
    )
    allocations: Mapped[list["ResourceAllocation"]] = relationship(
        back_populates="allocated_by",
        foreign_keys="ResourceAllocation.allocated_by_id",
    )


class Location(Base):
    __tablename__ = "locations"
    __table_args__ = (
        Index("ix_locations_area", "area"),
        Index("ix_locations_ward", "ward"),
        Index("ix_locations_coordinates", "latitude", "longitude"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    area: Mapped[str] = mapped_column(String(120), nullable=False)
    address: Mapped[str] = mapped_column(String(500), nullable=False)
    ward: Mapped[str | None] = mapped_column(String(120), nullable=True)
    latitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    longitude: Mapped[float | None] = mapped_column(Float, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )

    complaints: Mapped[list["CivicComplaint"]] = relationship(back_populates="location")


class MaintenanceTeam(Base):
    __tablename__ = "maintenance_teams"
    __table_args__ = (
        Index("ix_maintenance_teams_crew_status", "crew_type", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    code: Mapped[str] = mapped_column(
        String(40), nullable=False, unique=True, index=True
    )
    name: Mapped[str] = mapped_column(String(160), nullable=False)
    crew_type: Mapped[str] = mapped_column(String(40), nullable=False)
    status: Mapped[str] = mapped_column(
        String(40), nullable=False, default="Available", server_default="Available"
    )
    capacity_hours_per_shift: Mapped[float] = mapped_column(
        Float, nullable=False, default=8.0, server_default="8"
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, server_default="true"
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )

    complaints: Mapped[list["CivicComplaint"]] = relationship(
        back_populates="assigned_team",
        foreign_keys="CivicComplaint.assigned_team_id",
    )
    allocations: Mapped[list["ResourceAllocation"]] = relationship(
        back_populates="team"
    )


class CivicComplaint(Base):
    __tablename__ = "civic_complaints"
    __table_args__ = (
        Index("ix_civic_complaints_status_severity", "status", "severity"),
        Index("ix_civic_complaints_category", "category"),
        Index("ix_civic_complaints_reported_at", "reported_at"),
        Index("ix_civic_complaints_location_id", "location_id"),
        Index("ix_civic_complaints_reporter_id", "reporter_id"),
        Index("ix_civic_complaints_assigned_team_id", "assigned_team_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    reference_code: Mapped[str] = mapped_column(
        String(24), nullable=False, unique=True, index=True
    )
    title: Mapped[str] = mapped_column(String(220), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str] = mapped_column(String(40), nullable=False, default="other")
    severity: Mapped[str] = mapped_column(String(20), nullable=False, default="medium")
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="Reported", server_default="Reported"
    )
    priority_score: Mapped[int] = mapped_column(
        Integer, nullable=False, default=50, server_default="50"
    )
    safety_risk: Mapped[float] = mapped_column(
        Float, nullable=False, default=50.0, server_default="50"
    )
    affected_people: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    estimated_cost: Mapped[float] = mapped_column(
        Float, nullable=False, default=0.0, server_default="0"
    )
    estimated_hours: Mapped[float] = mapped_column(
        Float, nullable=False, default=1.0, server_default="1"
    )
    sla_hours: Mapped[int] = mapped_column(
        Integer, nullable=False, default=48, server_default="48"
    )
    crew_type: Mapped[str] = mapped_column(
        String(40), nullable=False, default="General", server_default="General"
    )
    ai_metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)

    reporter_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    location_id: Mapped[uuid.UUID] = mapped_column(
        Uuid,
        ForeignKey("locations.id", ondelete="RESTRICT"),
        nullable=False,
    )
    assigned_team_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid,
        ForeignKey("maintenance_teams.id", ondelete="SET NULL"),
        nullable=True,
    )

    reported_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        onupdate=utcnow,
        server_default=func.now(),
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    reporter: Mapped[User | None] = relationship(
        back_populates="complaints", foreign_keys=[reporter_id]
    )
    location: Mapped[Location] = relationship(back_populates="complaints")
    assigned_team: Mapped[MaintenanceTeam | None] = relationship(
        back_populates="complaints", foreign_keys=[assigned_team_id]
    )
    images: Mapped[list["ComplaintImage"]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ComplaintImage.created_at",
    )
    status_history: Mapped[list["ComplaintStatusHistory"]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ComplaintStatusHistory.changed_at",
    )
    allocations: Mapped[list["ResourceAllocation"]] = relationship(
        back_populates="complaint",
        cascade="all, delete-orphan",
        order_by="ResourceAllocation.created_at",
    )


class ComplaintImage(Base):
    __tablename__ = "complaint_images"
    __table_args__ = (Index("ix_complaint_images_complaint_id", "complaint_id"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("civic_complaints.id", ondelete="CASCADE"), nullable=False
    )
    url: Mapped[str] = mapped_column(String(2048), nullable=False)
    storage_key: Mapped[str | None] = mapped_column(String(512), nullable=True)
    caption: Mapped[str | None] = mapped_column(String(300), nullable=True)
    mime_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    width: Mapped[int | None] = mapped_column(Integer, nullable=True)
    height: Mapped[int | None] = mapped_column(Integer, nullable=True)
    size_bytes: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )

    complaint: Mapped[CivicComplaint] = relationship(back_populates="images")


class ComplaintStatusHistory(Base):
    __tablename__ = "complaint_status_history"
    __table_args__ = (
        Index("ix_status_history_complaint_changed", "complaint_id", "changed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    complaint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("civic_complaints.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(30), nullable=False)
    previous_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    changed_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    changed_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )

    complaint: Mapped[CivicComplaint] = relationship(back_populates="status_history")
    changed_by: Mapped[User | None] = relationship(
        back_populates="status_changes", foreign_keys=[changed_by_id]
    )


class ResourceAllocation(Base):
    __tablename__ = "resource_allocations"
    __table_args__ = (
        Index("ix_resource_allocations_plan", "plan_reference"),
        Index("ix_resource_allocations_complaint", "complaint_id"),
        Index("ix_resource_allocations_team", "team_id"),
        Index("ix_resource_allocations_schedule", "scheduled_start", "scheduled_end"),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    plan_reference: Mapped[str | None] = mapped_column(String(80), nullable=True)
    complaint_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("civic_complaints.id", ondelete="CASCADE"), nullable=False
    )
    team_id: Mapped[uuid.UUID] = mapped_column(
        Uuid, ForeignKey("maintenance_teams.id", ondelete="RESTRICT"), nullable=False
    )
    allocated_by_id: Mapped[uuid.UUID | None] = mapped_column(
        Uuid, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    scheduled_start: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    scheduled_end: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    estimated_cost: Mapped[float] = mapped_column(
        Float, nullable=False, default=0.0, server_default="0"
    )
    score: Mapped[int] = mapped_column(
        Integer, nullable=False, default=0, server_default="0"
    )
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, default="Planned", server_default="Planned"
    )
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=utcnow,
        server_default=func.now(),
    )

    complaint: Mapped[CivicComplaint] = relationship(back_populates="allocations")
    team: Mapped[MaintenanceTeam] = relationship(back_populates="allocations")
    allocated_by: Mapped[User | None] = relationship(
        back_populates="allocations", foreign_keys=[allocated_by_id]
    )
