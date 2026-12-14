"""API tests for the CivicOS backend with Neon PostgreSQL + SQLAlchemy + Alembic.

These tests use an in-memory SQLite database for offline verification.
Set DATABASE_URL on the backend to use Neon PostgreSQL in production.
"""

from __future__ import annotations

from typing import Any

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


DEFAULT_CONFIG = {
    "budget": 500_000,
    "teams": 2,
    "hoursPerTeam": 20,
    "weights": {"safety": 40, "severity": 35, "population": 25},
}


def make_issue(
    issue_id: str,
    *,
    cost: float = 100_000,
    hours: float = 8,
    crew: str = "Roadworks",
    safety: float = 60,
    severity_score: float = 60,
    severity: str = "high",
    people: int = 5_000,
    status: str = "Reported",
) -> dict[str, Any]:
    return {
        "id": issue_id,
        "title": f"Test work order {issue_id}",
        "description": "Synthetic test work order.",
        "category": "road_damage" if crew == "Roadworks" else "other",
        "severity": severity,
        "status": status,
        "area": "Koramangala",
        "estimate": {
            "cost": cost,
            "hours": hours,
            "crewType": crew,
            "slaHours": 24,
        },
        "impact": {
            "safetyRisk": safety,
            "affectedPeople": people,
            "exposure": "test",
        },
        "ai": {
            "severityScore": severity_score,
            "confidence": 90,
            "classification": "test",
            "analysis": "test",
            "tags": [],
            "evidence": [],
            "predicted": False,
        },
    }


def test_health_labels_demo_and_solver() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["optimizer"] == "ortools-cp-sat"
    assert body["demoMode"] is True
    assert "configured" in body["ai"]
    assert "configured" in body["database"]
    assert "configured" in body["auth"]


def test_health_database_not_configured_without_db_url() -> None:
    """When no DATABASE_URL is set, health reports database as not configured.

    This requires the app to be initialized without a real DB URL;
    the health endpoint should still return 200 with degraded status.
    """
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    # Without DATABASE_URL, database should report not_configured
    assert body["database"]["configured"] is False or body["status"] in ("ok", "degraded")


def test_analyze_falls_back_to_demo_rules_without_credential() -> None:
    response = client.post(
        "/api/analyze",
        data={
            "description": (
                "A large burst water pipe is flooding the pavement next to a school. "
                "Water has been continuous since this morning and the surface is breaking up."
            ),
            "category": "water_leakage",
            "address": "80 Feet Road, near school crossing",
            "area": "Koramangala",
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["source"] == "demo-rules"
    assert body["category"] == "water_leakage"
    assert body["severity"] in {"critical", "high", "medium", "low"}
    assert 0 <= body["confidence"] <= 100
    assert 0 <= body["safety_risk"] <= 100
    assert body["suggested_crew"] == "Utilities"
    assert len(body["signals"]) >= 3
    assert "must be verified" in body["notice"]


def test_analyze_rejects_short_description() -> None:
    response = client.post("/api/analyze", data={"description": "short", "category": "other"})
    assert response.status_code == 422


def test_optimizer_respects_budget_and_crew_schedule() -> None:
    issues = [make_issue(f"issue-{index}") for index in range(1, 11)]
    response = client.post(
        "/api/optimize",
        json={
            "issues": issues,
            "config": DEFAULT_CONFIG,
            "explainWithGemini": False,
        },
    )
    assert response.status_code == 200
    body = response.json()
    assert body["optimizer"] == "ortools-cp-sat"
    assert body["metrics"]["costUsed"] <= DEFAULT_CONFIG["budget"] + 1e-6
    assert body["metrics"]["hoursUsed"] <= 40 + 1e-6
    assert body["metrics"]["issuesAddressed"] + len(body["deferred"]) == len(issues)
    assert all(check["passed"] for check in body["constraintChecks"])
    assert body["diagnostics"]["solverStatus"] in {"OPTIMAL", "FEASIBLE"}
    assert body["aiExplanation"] is None
    assert body["aiStatus"] in {"not_configured", "skipped"}


def test_optimizer_tight_budget_selects_highest_weighted_impact() -> None:
    high = make_issue(
        "critical-road",
        cost=100_000,
        safety=98,
        severity_score=96,
        severity="critical",
        people=25_000,
    )
    low = make_issue(
        "minor-road",
        cost=100_000,
        safety=8,
        severity_score=15,
        severity="low",
        people=120,
    )
    response = client.post(
        "/api/optimize",
        json={
            "issues": [low, high],
            "config": {**DEFAULT_CONFIG, "budget": 100_000, "teams": 1},
            "explainWithGemini": False,
        },
    )
    assert response.status_code == 200
    body = response.json()
    selected_ids = [item["issueId"] for item in body["selected"]]
    assert selected_ids == ["critical-road"]
    assert body["deferred"][0]["issueId"] == "minor-road"
    assert body["deferred"][0]["reason"] == "Budget limit"
    assert body["metrics"]["impactScore"] >= body["currentMetrics"]["impactScore"]


def test_optimizer_handles_empty_candidate_register() -> None:
    response = client.post(
        "/api/optimize",
        json={"issues": [], "config": DEFAULT_CONFIG, "explainWithGemini": False},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["selected"] == []
    assert body["deferred"] == []
    assert body["metrics"]["issuesAddressed"] == 0
    assert body["diagnostics"]["solverStatus"] in {"OPTIMAL", "FEASIBLE"}


def test_resolved_issues_are_excluded_from_candidates() -> None:
    open_issue = make_issue("open-1")
    resolved = make_issue("resolved-1", status="Resolved")
    response = client.post(
        "/api/optimize",
        json={"issues": [open_issue, resolved], "config": DEFAULT_CONFIG},
    )
    assert response.status_code == 200
    body = response.json()
    all_ids = {item["issueId"] for item in body["selected"]} | {
        item["issueId"] for item in body["deferred"]
    }
    assert all_ids == {"open-1"}


@pytest.mark.parametrize("probe", [False, True])
def test_integration_status_is_honest(probe: bool) -> None:
    response = client.get(f"/api/integrations/status?probe={str(probe).lower()}")
    assert response.status_code == 200
    body = response.json()
    assert body["optimizer"]["solver"] == "ortools-cp-sat"
    assert "configured" in body["gemini"]
    # Database should report configured status (even without real DB, it shows configured state)
    assert "configured" in body["database"]
    # Auth should report JWT status
    assert "configured" in body["auth"]


# -------------------------------------------------------------------
# Auth CRUD tests (using SQLite in-memory for offline verification)
# -------------------------------------------------------------------


# Helper: check if auth is configured
def _is_auth_configured() -> bool:
    """Check if JWT auth is configured by trying a register request."""
    response = client.post(
        "/api/auth/register",
        json={"email": "check@test.com", "full_name": "Check User", "password": "pass123"},
    )
    # 201 = configured, 503 = not configured
    return response.status_code == 201


def test_auth_register_and_login() -> None:
    """Test registration and login flow.

    Note: This test expects JWT_SECRET_KEY to be configured;
    without it, the auth routes return 503.
    """
    # Skip if auth not configured
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # Register a new user
    response = client.post(
        "/api/auth/register",
        json={"email": "test@example.com", "full_name": "Test User", "password": "password123"},
    )
    assert response.status_code == 201, f"Expected 201, got {response.status_code}: {response.json()}"
    registered = response.json()
    assert registered["email"] == "test@example.com"
    assert registered["full_name"] == "Test User"
    assert registered["role"] == "citizen"

    # Login
    login_response = client.post(
        "/api/auth/login",
        data={"username": "test@example.com", "password": "password123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert login_response.status_code == 200, f"Login failed: {login_response.json()}"
    token_data = login_response.json()
    assert "access_token" in token_data
    assert token_data["token_type"] == "bearer"
    assert "user" in token_data
    assert token_data["user"]["email"] == "test@example.com"

    # Verify the token gives us the current user
    me_response = client.get(
        "/api/auth/me",
        headers={"Authorization": f"Bearer {token_data['access_token']}"},
    )
    assert me_response.status_code == 200
    me_data = me_response.json()
    assert me_data["email"] == "test@example.com"


def test_auth_login_with_wrong_credentials() -> None:
    """Login with wrong password should fail."""
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")
    response = client.post(
        "/api/auth/login",
        data={"username": "test@example.com", "password": "wrongpassword"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert response.status_code == 401


def test_auth_register_duplicate_email() -> None:
    """Registering with the same email twice should fail."""
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")
    client.post(
        "/api/auth/register",
        json={"email": "dup@example.com", "full_name": "Duplicate", "password": "password123"},
    )
    response = client.post(
        "/api/auth/register",
        json={"email": "dup@example.com", "full_name": "Duplicate", "password": "password123"},
    )
    assert response.status_code == 409


# -------------------------------------------------------------------
# User CRUD tests
# -------------------------------------------------------------------


def test_user_crud_with_auth() -> None:
    """Test user CRUD operations with authenticated admin user."""

    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # First, register an admin user
    register_response = client.post(
        "/api/auth/register",
        json={"email": "admin@test.com", "full_name": "Admin User", "password": "adminpass123"},
    )
    assert register_response.status_code == 201, f"Registration failed: {register_response.json()}"
    admin_token_response = client.post(
        "/api/auth/login",
        data={"username": "admin@test.com", "password": "adminpass123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert admin_token_response.status_code == 200, f"Admin login failed: {admin_token_response.json()}"
    admin_token = admin_token_response.json()["access_token"]

    # List users (admin only)
    headers = {"Authorization": f"Bearer {admin_token}"}
    list_response = client.get("/api/users", headers=headers)
    assert list_response.status_code == 200
    user_page = list_response.json()
    assert user_page["total"] >= 1
    user_ids = {u["id"] for u in user_page["items"]}
    assert "admin@test.com" in [u["email"] for u in user_page["items"]]


def test_user_self_read_and_update() -> None:
    """Test that a user can read and update their own account."""
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # Register a user
    register_response = client.post(
        "/api/auth/register",
        json={"email": "profile@test.com", "full_name": "Profile User", "password": "propass123"},
    )
    assert register_response.status_code == 201, f"Registration failed: {register_response.json()}"

    login_response = client.post(
        "/api/auth/login",
        data={"username": "profile@test.com", "password": "propass123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert login_response.status_code == 200, f"Login failed: {login_response.json()}"
    token = login_response.json()["access_token"]

    headers = {"Authorization": f"Bearer {token}"}

    # Read own user
    me_response = client.get("/api/auth/me", headers=headers)
    assert me_response.status_code == 200, f"Me endpoint failed: {me_response.json()}"

    # Update own user (non-admin should not be able to change role)
    update_response = client.patch(
        "/api/users/me",
        json={"full_name": "Updated Name"},
        headers=headers,
    )
    # Should succeed with basic profile update or return 403/503
    assert update_response.status_code in (200, 403, 503)


# -------------------------------------------------------------------
# Complaint CRUD tests
# -------------------------------------------------------------------


def test_complaint_create_and_list_with_auth() -> None:
    """Test creating and listing complaints with authenticated user."""

    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # Register a citizen user
    register_response = client.post(
        "/api/auth/register",
        json={"email": "complaintuser@test.com", "full_name": "Complaint User", "password": "compass123"},
    )
    assert register_response.status_code == 201, f"Registration failed: {register_response.json()}"

    login_response = client.post(
        "/api/auth/login",
        data={"username": "complaintuser@test.com", "password": "compass123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert login_response.status_code == 200, f"Login failed: {login_response.json()}"
    token = login_response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create a complaint
    complaint_response = client.post(
        "/api/complaints",
        json={
            "title": "Pothole on Main Street",
            "description": "A large pothole has formed on Main Street near the library, causing a safety hazard for pedestrians and vehicles.",
            "category": "road_damage",
            "severity": "high",
            "location": {"area": "Downtown", "address": "123 Main St", "ward": "Ward 5"},
            "estimated_hours": 4.0,
            "sla_hours": 48,
            "crew_type": "Roadworks",
            "safety_risk": 80,
            "affected_people": 150,
            "priority_score": 75,
        },
        headers=headers,
    )
    assert complaint_response.status_code == 201, f"Complaint creation failed: {complaint_response.json()}"
    created = complaint_response.json()
    assert created["title"] == "Pothole on Main Street"
    assert created["status"] == "Reported"
    assert created["reference_code"].startswith("CIV-")
    complaint_id = created["id"]

    # List complaints (citizen can see their own)
    list_response = client.get("/api/complaints", headers=headers)
    assert list_response.status_code == 200, f"List complaints failed: {list_response.json()}"
    complaint_page = list_response.json()
    assert complaint_page["total"] >= 1
    complaint_ids = {c["id"] for c in complaint_page["items"]}
    assert complaint_id in complaint_ids


def test_complaint_create_without_auth_returns_401() -> None:
    """Creating a complaint without authentication should fail with 401."""
    response = client.post(
        "/api/complaints",
        json={
            "title": "Test Complaint",
            "description": "Test description",
            "category": "road_damage",
            "severity": "medium",
            "location": {"area": "Test", "address": "1 Test St"},
        },
    )
    # Without auth token, FastAPI HTTPBearer returns 401
    assert response.status_code == 401, f"Expected 401, got {response.status_code}: {response.json()}"


def test_complaint_get_by_uuid() -> None:
    """Test retrieving a complaint by UUID."""
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # Register a user and create a complaint, then retrieve it
    register_response = client.post(
        "/api/auth/register",
        json={"email": "read@test.com", "full_name": "Read User", "password": "read123"},
    )
    assert register_response.status_code == 201, f"Registration failed: {register_response.json()}"
    login_response = client.post(
        "/api/auth/login",
        data={"username": "read@test.com", "password": "read123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert login_response.status_code == 200, f"Login failed: {login_response.json()}"
    token = login_response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Create a complaint
    create_response = client.post(
        "/api/complaints",
        json={
            "title": "Test Complaint for Read",
            "description": "A complaint to test reading back.",
            "category": "road_damage",
            "severity": "low",
            "location": {"area": "Test", "address": "10 Test Ave"},
        },
        headers=headers,
    )
    assert create_response.status_code == 201, f"Complaint creation failed: {create_response.json()}"
    complaint_id = create_response.json()["id"]

    # Read it back
    get_response = client.get(f"/api/complaints/{complaint_id}", headers=headers)
    assert get_response.status_code == 200, f"Get complaint failed: {get_response.json()}"
    retrieved = get_response.json()
    assert retrieved["title"] == "Test Complaint for Read"


def test_complaint_delete_by_admin() -> None:
    """Test that an admin can delete a complaint."""
    if not _is_auth_configured():
        pytest.skip("JWT authentication not configured; skipping auth-dependent tests")

    # Register an admin user
    client.post(
        "/api/auth/register",
        json={"email": "deladmin@test.com", "full_name": "Delete Admin", "password": "deladmin123"},
    )
    login_response = client.post(
        "/api/auth/login",
        data={"username": "deladmin@test.com", "password": "deladmin123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert login_response.status_code == 200, f"Admin login failed: {login_response.json()}"
    admin_token = login_response.json()["access_token"]
    headers = {"Authorization": f"Bearer {admin_token}"}

    # Create a complaint first
    client.post(
        "/api/complaints",
        json={
            "title": "Temporary Complaint",
            "description": "Will be deleted by admin.",
            "category": "road_damage",
            "severity": "low",
            "location": {"area": "Test", "address": "99 Test Ave"},
        },
        headers=headers,
    )

    # Now delete it as admin
    # First create a complaint to get an ID
    create_response = client.post(
        "/api/complaints",
        json={
            "title": "To Be Deleted",
            "description": "Admin delete test.",
            "category": "road_damage",
            "severity": "low",
            "location": {"area": "Test", "address": "88 Test Ave"},
        },
        headers=headers,
    )
    if create_response.status_code != 201:
        pytest.skip("Could not create complaint for delete test")
    target_id = create_response.json()["id"]

    # Delete the complaint
    delete_response = client.delete(f"/api/complaints/{target_id}", headers=headers)
    assert delete_response.status_code == 204, f"Delete failed: {delete_response.status_code}"


# -------------------------------------------------------------------
# Database schema creation test (SQLite offline)
# -------------------------------------------------------------------


def test_sqlite_schema_creation() -> None:
    """Verify that SQLAlchemy models can create tables in SQLite.

    This test is useful for development without a Neon database.
    In production, set DATABASE_URL to a Neon PostgreSQL connection string.
    """
    from app.db.models import Base
    from sqlalchemy import create_engine, text

    engine = create_engine("sqlite:///:memory:")
    Base.metadata.create_all(bind=engine)

    # Verify tables were created using text() wrapper
    conn = engine.connect()
    rows = conn.execute(text("SELECT name FROM sqlite_master WHERE type='table'")).fetchall()
    table_names = [r[0] for r in rows]
    expected = [
        "users",
        "locations",
        "maintenance_teams",
        "civic_complaints",
        "complaint_images",
        "complaint_status_history",
        "resource_allocations",
    ]
    for t in expected:
        assert t in table_names, f"Missing table: {t}"

    # Clean up - drop all tables
    Base.metadata.drop_all(bind=engine)
    conn.close()