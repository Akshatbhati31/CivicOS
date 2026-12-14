# CivicOS frontend

React 19 + TypeScript + Vite client for CivicOS, the city intelligence demo. It is fully functional without a backend: all data is deterministic sample material persisted in `localStorage`, and AI/optimizer outputs are explicitly labelled.

## Run

```powershell
npm install
npm run dev
```

Open <http://localhost:5173>.

## Optional FastAPI backend

The optimizer can use a real OR-Tools CP-SAT plan and report triage can use Gemini through the FastAPI service. Create `.env.local`:

```dotenv
VITE_API_URL=http://localhost:8000
```

Restart Vite after changing the value. The optimizer shows whether it is using `OR-TOOLS CP-SAT` or the local `demo-constraint-solver`; failures fall back with a visible warning. Never place secrets in a `VITE_` variable.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Vite dev server on port 5173 |
| `npm run build` | TypeScript project build + production bundle |
| `npm run preview` | Preview the production build |
| `npm run lint` | Oxlint (warnings only) |

## Routes

- `/` — landing page
- `/portal` — citizen report and tracking flow
- `/dashboard` — command overview
- `/dashboard/map` — live city map
- `/dashboard/reports` — filterable civic register
- `/dashboard/reports/:issueId` — issue detail and workflow
- `/dashboard/intelligence` — AI City Brain
- `/dashboard/optimizer` — constrained resource optimizer
- `/dashboard/analytics` — analytics and SLA posture
- `/dashboard/settings` — workspace, integrations, demo reset
- `*` — not found

## Demo behavior

- 133 fixed-seed reports around Bengaluru; no production feeds.
- Workspace state keys: `civic-os.issues.v1`, `civic-os.notifications.v1`, `civic-os.tracked.v1`, `civic-os.workspace-settings.v1`.
- Reset from **Settings → Demo data** or clear those keys.
- Capture art in `public/captures/` is generated SVG illustration, not real photography.
- The local classifier and local solver are deterministic mirrors of the policy demo; they are not presented as Gemini or CP-SAT output.

## Stack

React, TypeScript, Vite, Tailwind CSS, Framer Motion, Recharts, Leaflet with CARTO dark tiles, Lucide, React Router.

## Build check

```powershell
npm run build
```

The app uses route-level lazy loading and Vite vendor chunk splitting. `CategoryDonut` and the main vendor bundle currently trigger Vite's 500 kB chunk advisory; they are lazy-loaded pages/assets, not a functional error.
