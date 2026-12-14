# CivicOS backend

FastAPI service for deterministic report triage, JWT authentication and a genuine
OR-Tools CP-SAT resource optimizer backed by Neon PostgreSQL. It is designed to
run with **no credentials** so the deterministic demo and OR-Tools optimizer
remain usable offline; database-backed routes return 503 until `DATABASE_URL` is
configured.

## What is real vs. simulated

- **Real:** constraint solver output, budget and crew-capacity enforcement,
  per-team non-overlapping schedules, cost/hour arithmetic, deterministic
  fallback classification, Neon PostgreSQL persistence, JWT authentication.
- **Optional:** Gemini structured inference. Its status is reported through
  `/api/health` and `/api/integrations/status`.
- **Simulated:** the 133-report Bengaluru register shipped in the frontend. It
  is deterministic sample data, not municipal production data.
- **Never:** an LLM choosing allocations, inventing costs, claiming a site
  inspection, or producing an unlabeled "live" result.

## Setup (Windows PowerShell)

```powershell
cd backend
& 'D:\code\python 3.12.9\python.exe' -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
# Load values into the current shell only if you want integrations.
# Set variables explicitly so secrets are not echoed to history.
Get-Content .env | ForEach-Object { setx $env:$(split-path -Path $_ -Leaf) -Value $_.Trim() }
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Open <http://localhost:8000/docs> for the OpenAPI surface.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service, solver, database and auth readiness; never returns secrets |
| POST | `/api/analyze` | Multipart report triage; Gemini structured JSON or `demo-rules` fallback |
| POST | `/api/optimize` | CP-SAT selection + per-team scheduling; returns `ortools-cp-sat` |
| GET | `/api/integrations/status?probe=true` | Configured/integration reachability |
| POST | `/api/auth/register` | Register a citizen account (requires `JWT_SECRET_KEY`) |
| POST | `/api/auth/login` | Issue a JWT access token |
| GET | `/api/auth/me` | Current authenticated user (requires bearer token) |
| GET | `/api/users` | List users (admin only) |
| POST | `/api/users` | Create a user (admin only) |
| GET | `/api/users/{user_id}` | Read a user |
| PATCH | `/api/users/{user_id}` | Update a user |
| DELETE | `/api/users/{user_id}` | Deactivate a user (admin only) |
| POST | `/api/complaints` | Create a civic complaint (authenticated citizen) |
| GET | `/api/complaints` | List civic complaints |
| GET | `/api/complaints/{identifier}` | Read a complaint by UUID or CIV reference code |
| PATCH | `/api/complaints/{identifier}` | Update a complaint |
| DELETE | `/api/complaints/{identifier}` | Delete a complaint (admin only) |

### Analyze a report

```powershell
curl.exe -X POST http://localhost:8000/api/analyze `
  -F "description=A burst pipe is flooding the road beside a school." `
  -F "category=water_leakage" `
  -F "address=80 Feet Road" `
  -F "area=Koramangala"
```

The response always includes `source` (`gemini` or `demo-rules`) and a `notice`
explaining verification requirements.

### Optimize a plan

Post the same `issues` array used by the frontend plus a config:

```json
{
  "issues": [
    {
      "id": "CIV-2520",
      "title": "Open drain collapse",
      "severity": "critical",
      "status": "Reported",
      "estimate": { "cost": 230000, "hours": 11, "crewType": "Utilities", "slaHours": 6 },
      "impact": { "safetyRisk": 97, "affectedPeople": 28000 },
      "ai": { "severityScore": 95 }
    }
  ],
  "config": {
    "budget": 5000000,
    "teams": 6,
    "hoursPerTeam": 32,
    "weights": { "safety": 40, "severity": 35, "population": 25 }
  },
  "explainWithGemini": true
}

The solver:

1. Filters resolved work orders.
2. Scores each candidate from the supplied safety, severity and population inputs.
3. Maximizes weighted impact under a hard budget and optional interval
   scheduling for each crew, with `NoOverlap` per team.
4. Returns allocations, deferred reasons, a severity-first baseline,
   constraint checks and deterministic explanation strings.
5. Optionally asks Gemini for a grounded narrative. Gemini receives only the
   solved figures and cannot change the allocation. `aiStatus` and
   `aiExplanation.source` make the provenance explicit.

## Tests

```powershell
.\.venv\Scripts\python.exe -m pytest -q
```

The optimizer tests assert budget limits, crew-hour limits, non-overlapping
intervals, coverage, and that a tight budget funds the higher-impact order.

The integration status tests verify that `/api/health` and
`/api/integrations/status` report honest readiness without exposing secrets.

## Environment variables

See `.env.example`. The backend auto-loads `.env` from its directory. Export
variables in the process environment or use your process manager's env handling.

| Variable | Required? | Description |
| --- | --- | --- |
| `DATABASE_URL` | No | Neon PostgreSQL connection string \
  (`postgresql+psycopg://user:password@neon.tech/dbname`). \
  When omitted, the API starts in demo mode; database-backed routes return 503. |
| `JWT_SECRET_KEY` | No | Secret key for JWT bearer token signing. \
  When omitted, `/api/auth/register`, `/api/auth/login`, and `/api/auth/me` \
  return 503. |
| `JWT_ALGORITHM` | No | HS256 (default) or RS256. |
| `GEMINI_API_KEY` | No | Google AI Studio key for Gemini structured inference. |
| `GEMINI_MODEL` | No | `gemini-2.5-flash` (default). |
| `CORS_ORIGINS` | No | Comma-separated list of allowed browser origins. |
| `OPTIMIZER_TIME_LIMIT_SECONDS` | No | CP-SAT solver time limit in seconds. |
| `OPTIMIZER_MAX_ISSUES` | No | Maximum number of work orders the solver will accept. |
| `MAX_IMAGE_BYTES` | No | Maximum upload size in bytes. |

## Neon PostgreSQL setup

1. Create a Neon project at <https://neon.tech>.
2. Connect to your Neon branch via the `psql` or `pg` CLI, or via the Neon UI.
3. Note the connection string displayed by Neon (format:
   `postgresql+psycopg://user:password@endpoint.neon.tech/dbname`).
4. Set `DATABASE_URL` on the backend to that connection string.
5. The backend will auto-create the required tables on first startup if using
   SQLite, or you can run `alembic upgrade head` against your Neon project.

### Alembic migrations

The project uses Alembic for PostgreSQL schema evolution.

```powershell
# From the backend directory:
.\.venv\Scripts\python.exe -m alembic init alembic  # (if not already initialized)
.\.venv\Scripts\python.exe -m alembic migration "descriptive message"
.\.venv\Scripts\python.exe -m alembic upgrade head      # apply pending migrations
.\.venv\Scripts\python.exe -m alembic downgrade -1      # rollback last migration
.\.venv\Scripts\python.exe -m alembic current          # show current revision
```

The initial migration creates seven tables: `users`, `locations`,
`maintenance_teams`, `civic_complaints`, `complaint_images`,
`complaint_status_history`, `resource_allocations`.

To generate a new migration after model changes:

```powershell
.\.venv\Scripts\python.exe -m alembic revision --autogenerate -m "describe changes"
```

### Database readiness probes

- `GET /api/health` reports `database.status` as `reachable`, `unreachable`, or
  `not_configured` (when `DATABASE_URL` is not set).
- `GET /api/integrations/status?probe=true` probes the Neon connection and
  reports status honestly.

## Gemini (optional)

Set `GEMINI_API_KEY` and optionally `GEMINI_MODEL` on the server. Requests use
`responseMimeType: application/json` with an explicit response schema. Failures,
missing keys and invalid JSON all fall back to `demo-rules`; no fabricated
Gemini label is returned.

## CORS

The backend configures CORS for local development and Vercel deployment. By
default allowed origins are:

- `http://localhost:5173` (Vite dev server)
- `http://127.0.0.1:5173` (Vite dev server, alternative port)
- `http://localhost:4173` (Vite dev server, alternative port)
- `http://127.0.0.1:4173` (Vite dev server, alternative port)

These can be overridden by setting the `CORS_ORIGINS` (comma-separated) and
`CORS_ORIGIN_REGEX` environment variables on the backend.

## Deployment

### Vercel (frontend only)

The frontend can be deployed to Vercel with Root Directory `frontend`. The
`frontend/vercel.json` file provides a Rewrite for all routes to `/docs` so that
client-side routing works.

Set the following environment variables in the Vercel dashboard:

- `VITE_API_URL` — the URL of the FastAPI backend (e.g.
  `https://my-civicos-api.onrender.com`)
- `GEMINI_API_KEY` (optional)

Do **not** set `DATABASE_URL`, `JWT_SECRET_KEY`, or other server-side secrets
in Vercel environment variables; those must remain on the backend runtime.

### FastAPI on Render/Railway

Deploy the FastAPI backend to Render or Railway. The service runs `uvicorn
app.main:app --port $PORT`. Set the following environment variables in the
dashboard:

- `DATABASE_URL` — Neon PostgreSQL connection string
- `JWT_SECRET_KEY` — secret for signing JWT tokens
- `GEMINI_API_KEY` (optional)
- `CORS_ORIGINS` (optional, override default local origins)

### Combined deployment (single service)

It is possible to deploy FastAPI + built frontend as a single service on Render
or Railway, serving static files from the FastAPI app. This is optional; the
separate Vercel + Render split is the recommended approach.

1. Install `fastapi.staticfiles` middleware in `app.main`.
2. Build the frontend: `cd frontend && npm run build`.
3. Point the static file serving to the `frontend/dist` folder.
4. Set all environment variables listed above.

## What changed from Supabase

- **Database:** Supabase PostgREST adapter removed. Reports now persist to
  Neon PostgreSQL via SQLAlchemy ORM and Alembic migrations.
- **Auth:** JWT bearer authentication added (`JWT_SECRET_KEY`, `/api/auth/*`).
- **API:** `/api/issues` endpoint removed. Use `/api/complaints` for CRUD operations.
- **Config:** `SUPABASE_URL`/`SUPABASE_SERVICE_ROLE_KEY` replaced by
  `DATABASE_URL` and `JWT_SECRET_KEY`.
- **Migrations:** `db/schema.sql` replaced by Alembic versioned migrations.
- **Readiness:** `/api/health` and `/api/integrations/status` now report
  Neon PostgreSQL status instead of Supabase reachability.

## Supabase removed

All Supabase references have been removed from the codebase. The former
`/api/issues` endpoint and `supabase_store.py` adapter are gone. Reports are
persisted server-side to Neon PostgreSQL (when `DATABASE_URL` is configured) or
stay in browser `localStorage` in demo mode.