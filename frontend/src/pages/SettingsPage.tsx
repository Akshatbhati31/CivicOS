import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  BrainCircuit,
  Building2,
  Check,
  Copy,
  Cpu,
  Database,
  Download,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { DemoTag } from '@/components/ui/Badge'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Field, Toggle } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { useCivicData } from '@/context/CivicDataContext'
import { CITY, TEAMS } from '@/data/constants'
import { cn, formatDate, formatNumber } from '@/lib/utils'

const SETTINGS_KEY = 'civic-os.workspace-settings.v1'

type AlertKey = 'critical' | 'dailyDigest' | 'clusterBriefings' | 'assignmentEmail'

interface WorkspaceSettings {
  workspaceName: string
  timezone: string
  dateFormat: string
  role: string
  alerts: Record<AlertKey, boolean>
}

const DEFAULT_SETTINGS: WorkspaceSettings = {
  workspaceName: 'Bengaluru Metro Command',
  timezone: 'Asia/Kolkata',
  dateFormat: 'DD MMM YYYY',
  role: 'City Ops Lead',
  alerts: {
    critical: true,
    dailyDigest: true,
    clusterBriefings: true,
    assignmentEmail: false,
  },
}

const ROLES = ['City Ops Lead', 'Intelligence Analyst', 'Field Supervisor']
const TIMEZONES = ['Asia/Kolkata', 'UTC', 'Asia/Dubai', 'Europe/London', 'Asia/Singapore']
const DATE_FORMATS = ['DD MMM YYYY', 'MMM DD, YYYY', 'YYYY-MM-DD']

type IntegrationKey = 'gemini' | 'neon' | 'solver'

interface IntegrationContent {
  title: string
  summary: string
  env: string[]
  endpoints: string[]
  icon: typeof BrainCircuit
  accent: string
}

const INTEGRATIONS: Record<IntegrationKey, IntegrationContent> = {
  gemini: {
    title: 'Gemini structured analysis',
    summary:
      'The FastAPI backend sends report text and optional imagery to Gemini with a strict JSON response schema. If no key is configured, the API falls back to the same deterministic classifier used in this frontend.',
    env: [
      'GEMINI_API_KEY=your-google-ai-studio-key',
      'GEMINI_MODEL=gemini-2.5-flash',
      'VITE_API_URL=http://localhost:8000',
    ],
    endpoints: ['POST /api/analyze', 'response.source = "gemini" | "demo-rules"'],
    icon: BrainCircuit,
    accent: '#38BDF8',
  },
  neon: {
    title: 'Neon PostgreSQL',
    summary:
      'The backend persists reports, assignments and audit notes to Neon PostgreSQL via SQLAlchemy ORM. Authentication is via JWT bearer tokens. The frontend demo uses browser-local storage until an API is configured.',
    env: [
      'DATABASE_URL=postgresql+psycopg://user:password@neon-host/neon-db',
      'JWT_SECRET_KEY=your-jwt-secret',
      'VITE_API_URL=http://localhost:8000',
    ],
    endpoints: ['GET /api/integrations/status', 'POST /api/complaints', 'GET /api/complaints'],
    icon: Database,
    accent: '#34D399',
  },
  solver: {
    title: 'OR-Tools CP-SAT optimizer',
    summary:
      'The backend solves the dispatch problem as a constrained selection and scheduling model: one crew per order, budget ceiling, per-trade hours, and weighted public impact. Output is labelled ortools-cp-sat and includes a computed explanation ledger.',
    env: [
      'ORTOOLS_TIME_LIMIT_SECONDS=8',
      'OPTIMIZER_WORKERS=8',
      'VITE_API_URL=http://localhost:8000',
    ],
    endpoints: ['POST /api/optimize', 'solver = "ortools-cp-sat"'],
    icon: Cpu,
    accent: '#818CF8',
  },
}

function readSettings(): WorkspaceSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<WorkspaceSettings>
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      alerts: { ...DEFAULT_SETTINGS.alerts, ...(parsed.alerts ?? {}) },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function SettingsPage() {
  const { issues, notifications, teams, refreshDemo, resetDemo, notify } = useCivicData()
  const [settings, setSettings] = useState<WorkspaceSettings>(readSettings)
  const [dirty, setDirty] = useState(false)
  const [lastSaved, setLastSaved] = useState<Date | null>(null)
  const [integration, setIntegration] = useState<IntegrationKey | null>(null)
  const [restoreOpen, setRestoreOpen] = useState(false)

  const apiUrl = (import.meta.env.VITE_API_URL as string | undefined) ?? ''

  const updateSettings = (updater: (current: WorkspaceSettings) => WorkspaceSettings) => {
    setSettings((current) => updater(current))
    setDirty(true)
  }

  const saveSettings = () => {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      setDirty(false)
      setLastSaved(new Date())
      notify({
        title: 'Workspace settings saved',
        description: 'Preferences are stored locally for this demo tenant.',
        tone: 'success',
      })
    } catch {
      notify({
        title: 'Unable to save settings',
        description: 'Browser storage is unavailable in this context.',
        tone: 'error',
      })
    }
  }

  const restoreDefaults = () => {
    setSettings({
      ...DEFAULT_SETTINGS,
      alerts: { ...DEFAULT_SETTINGS.alerts },
    })
    setDirty(true)
    notify({
      title: 'Defaults loaded',
      description: 'Save changes to persist the restored workspace preferences.',
      tone: 'info',
    })
  }

  const exportWorkspace = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      environment: 'CivicOS deterministic demo',
      city: CITY,
      settings,
      issues,
      teams,
      notifications,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = 'civicos-workspace-export.json'
    anchor.click()
    URL.revokeObjectURL(url)
    notify({
      title: 'Workspace exported',
      description: `${issues.length} reports and current preferences downloaded as JSON.`,
      tone: 'success',
    })
  }

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      notify({ title: `${label} copied`, description: 'Clipboard updated.', tone: 'success' })
    } catch {
      notify({
        title: 'Clipboard unavailable',
        description: 'Your browser blocked clipboard access.',
        tone: 'warning',
      })
    }
  }

  const content = integration ? INTEGRATIONS[integration] : null
  const citizenReports = issues.filter((issue) => issue.source === 'citizen').length
  const resolved = issues.filter((issue) => issue.status === 'Resolved').length
  const open = issues.length - resolved

  return (
    <div>
      <PageHeader
        eyebrow="System / Workspace"
        title="Settings"
        description="Workspace preferences, demo data controls and integration readiness for the CivicOS command environment."
        meta={<DemoTag className="ml-1" />}
        actions={
          <>
            {lastSaved && (
              <span className="hidden items-center gap-1.5 font-mono text-[7.5px] uppercase tracking-[0.1em] text-civic-green/70 sm:flex">
                <Check className="h-2.5 w-2.5" /> Saved {formatDate(lastSaved.toISOString(), true)}
              </span>
            )}
            <Button
              variant={dirty ? 'primary' : 'secondary'}
              leadingIcon={<Save className="h-3.5 w-3.5" />}
              onClick={saveSettings}
              disabled={!dirty}
            >
              {dirty ? 'Save changes' : 'Saved'}
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-7">
          <Panel>
            <PanelHeader
              eyebrow="Workspace profile"
              title="Command environment"
              description="Local demo tenant"
              action={
                <span
                  className={cn(
                    'rounded border px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em]',
                    dirty
                      ? 'border-civic-amber/20 bg-civic-amber/[0.05] text-civic-amber/80'
                      : 'border-white/[0.07] bg-white/[0.02] text-slate-600',
                  )}
                >
                  {dirty ? 'Unsaved changes' : 'In sync'}
                </span>
              }
            />
            <div className="grid gap-3.5 p-4 sm:grid-cols-2">
              <Field label="Workspace name" htmlFor="workspace-name" className="sm:col-span-2">
                <input
                  id="workspace-name"
                  value={settings.workspaceName}
                  onChange={(event) =>
                    updateSettings((current) => ({ ...current, workspaceName: event.target.value }))
                  }
                  className="civic-input h-9 py-0 text-[11.5px]"
                />
              </Field>
              <Field label="Command scope" htmlFor="command-scope" hint="Read-only in demo">
                <input
                  id="command-scope"
                  value={`${CITY.name} · ${CITY.area}`}
                  readOnly
                  className="civic-input h-9 cursor-not-allowed py-0 text-[11.5px] text-slate-500"
                />
              </Field>
              <Field label="Local demo role" htmlFor="demo-role" hint="Not production Auth">
                <select
                  id="demo-role"
                  value={settings.role}
                  onChange={(event) =>
                    updateSettings((current) => ({ ...current, role: event.target.value }))
                  }
                  className="civic-select h-9 py-0 text-[11.5px]"
                >
                  {ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Timezone" htmlFor="timezone">
                <select
                  id="timezone"
                  value={settings.timezone}
                  onChange={(event) =>
                    updateSettings((current) => ({ ...current, timezone: event.target.value }))
                  }
                  className="civic-select h-9 py-0 text-[11.5px]"
                >
                  {TIMEZONES.map((timezone) => (
                    <option key={timezone} value={timezone}>
                      {timezone}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Date format" htmlFor="date-format">
                <select
                  id="date-format"
                  value={settings.dateFormat}
                  onChange={(event) =>
                    updateSettings((current) => ({ ...current, dateFormat: event.target.value }))
                  }
                  className="civic-select h-9 py-0 text-[11.5px]"
                >
                  {DATE_FORMATS.map((format) => (
                    <option key={format} value={format}>
                      {format}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.055] bg-white/[0.012] px-4 py-2.5">
              <span className="text-[8px] leading-relaxed text-slate-600">
                Preferences are stored in this browser only. Role switching is a demo identity
                selector, not an authentication claim.
              </span>
              <button
                onClick={restoreDefaults}
                className="flex shrink-0 items-center gap-1 text-[8.5px] text-slate-500 transition hover:text-slate-300"
              >
                <RotateCcw className="h-2.5 w-2.5" /> Restore defaults
              </button>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="Notifications"
              title="Signal alert preferences"
              action={<Bell className="h-3.5 w-3.5 text-slate-600" />}
            />
            <div className="divide-y divide-white/[0.045] px-4">
              <Toggle
                checked={settings.alerts.critical}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    ...current,
                    alerts: { ...current.alerts, critical: checked },
                  }))
                }
                label="Critical report alerts"
                description="Surface incoming critical reports in the topbar signal feed."
              />
              <Toggle
                checked={settings.alerts.clusterBriefings}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    ...current,
                    alerts: { ...current.alerts, clusterBriefings: checked },
                  }))
                }
                label="Cluster briefings"
                description="Notify when the pattern engine detects a new recurring failure cluster."
              />
              <Toggle
                checked={settings.alerts.dailyDigest}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    ...current,
                    alerts: { ...current.alerts, dailyDigest: checked },
                  }))
                }
                label="Daily operations digest"
                description="Queue a 07:00 IST summary of open work orders and SLA exposure."
              />
              <Toggle
                checked={settings.alerts.assignmentEmail}
                onChange={(checked) =>
                  updateSettings((current) => ({
                    ...current,
                    alerts: { ...current.alerts, assignmentEmail: checked },
                  }))
                }
                label="Assignment email copy"
                description="Email a copy of dispatch changes to the demo tenant inbox. No mail is sent in demo mode."
              />
            </div>
            <div className="border-t border-white/[0.055] bg-white/[0.012] px-4 py-2">
              <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                Preferences only · demo transport not connected
              </span>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="Demo data controls"
              title="Local dataset & persistence"
              action={<Database className="h-3.5 w-3.5 text-slate-600" />}
            />
            <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-4">
              {[
                ['Total records', formatNumber(issues.length)],
                ['Open', formatNumber(open)],
                ['Citizen submitted', formatNumber(citizenReports)],
                ['Resolved', formatNumber(resolved)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="rounded-md border border-white/[0.06] bg-white/[0.014] px-2.5 py-2"
                >
                  <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                    {label}
                  </div>
                  <div className="num mt-1 text-[15px] text-slate-300">{value}</div>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 px-4 pb-4">
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<Download className="h-3.5 w-3.5" />}
                onClick={exportWorkspace}
              >
                Export workspace JSON
              </Button>
              <Button
                variant="secondary"
                size="sm"
                leadingIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={refreshDemo}
              >
                Sync demo telemetry
              </Button>
              <Button
                variant="danger"
                size="sm"
                leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setRestoreOpen(true)}
              >
                Restore seed dataset
              </Button>
            </div>
            <div className="flex items-start gap-2 border-t border-civic-amber/[0.12] bg-civic-amber/[0.025] px-4 py-2.5">
              <TriangleAlert className="mt-0.5 h-3 w-3 shrink-0 text-civic-amber/70" />
              <p className="text-[8.5px] leading-relaxed text-slate-500">
                This environment uses deterministic sample data persisted in browser localStorage.
                Restoring the seed clears local reports, assignments, audit notes and tracked
                complaint IDs. No production system is connected.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:col-span-5">
          <Panel>
            <PanelHeader eyebrow="Identity" title="Demo administrator" />
            <div className="p-4">
              <div className="flex items-center gap-3">
                <span className="relative grid h-11 w-11 place-items-center rounded-full border border-white/[0.12] bg-gradient-to-br from-[#1b2a3f] to-[#0e1724] text-[12px] font-medium text-slate-300">
                  AS
                  <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-ink-850 bg-civic-green" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium text-slate-200">Aditya Sharma</div>
                  <div className="mt-0.5 text-[9.5px] text-slate-500">a.sharma@civicos.demo</div>
                  <div className="mt-1.5 inline-flex items-center gap-1 rounded border border-civic-cyan/15 bg-civic-cyan/[0.05] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-cyan/75">
                    <UserRound className="h-2 w-2" /> {settings.role} · demo
                  </div>
                </div>
              </div>
              <div className="mt-4 space-y-1.5 rounded-md border border-white/[0.06] bg-white/[0.014] p-2.5">
                {[
                  ['Command', `${CITY.name} · ${CITY.area}`],
                  ['Tenant', settings.workspaceName],
                  ['Timezone', settings.timezone],
                  ['Record scope', `${issues.length} reports · ${teams.length || TEAMS.length} crews`],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 text-[8.5px]">
                    <span className="shrink-0 text-slate-600">{label}</span>
                    <span className="truncate text-right text-slate-400">{value}</span>
                  </div>
                ))}
              </div>
              <Link to="/portal" className="mt-3 block">
                <Button variant="secondary" size="sm" className="w-full">
                  Open citizen portal
                </Button>
              </Link>
            </div>
          </Panel>

          <Panel>
            <PanelHeader
              eyebrow="Integrations"
              title="System readiness"
              action={
                <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.04] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-amber/70">
                  Demo fallback
                </span>
              }
            />
            <div className="divide-y divide-white/[0.045]">
              {(Object.keys(INTEGRATIONS) as IntegrationKey[]).map((key) => {
                const item = INTEGRATIONS[key]
                const Icon = item.icon
                const status =
                  key === 'gemini'
                    ? apiUrl
                      ? 'Backend linked · key optional'
                      : 'Demo classifier active'
                    : key === 'neon'
                      ? 'Neon PostgreSQL configured'
                      : apiUrl
                        ? 'API route configured'
                        : 'Local demo solver active'
                return (
                  <div key={key} className="flex items-start gap-2.5 px-3.5 py-3">
                    <span
                      className="grid h-7 w-7 shrink-0 place-items-center rounded-md border"
                      style={{
                        color: item.accent,
                        borderColor: `${item.accent}26`,
                        backgroundColor: `${item.accent}0D`,
                      }}
                    >
                      <Icon className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[10px] font-medium text-slate-300">{item.title}</span>
                        <span className="rounded border border-white/[0.06] bg-white/[0.02] px-1 py-0.5 font-mono text-[6px] uppercase tracking-[0.08em] text-slate-600">
                          {key === 'solver' ? 'CP-SAT' : key}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[8px] text-slate-600">{status}</div>
                    </div>
                    <button
                      onClick={() => setIntegration(key)}
                      className="focus-ring shrink-0 rounded border border-white/[0.07] px-1.5 py-1 text-[8px] text-slate-500 transition hover:border-civic-cyan/20 hover:text-slate-300"
                    >
                      Setup
                    </button>
                  </div>
                )
              })}
            </div>
            <div className="border-t border-white/[0.055] bg-white/[0.012] px-3.5 py-2">
              <span className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-700">
                VITE_API_URL {apiUrl ? '· configured' : '· not set'}
              </span>
            </div>
          </Panel>

          <Panel>
            <PanelHeader eyebrow="Environment" title="Build & runtime" />
            <div className="p-4">
              <div className="space-y-1.5 rounded-md border border-white/[0.06] bg-white/[0.014] p-2.5">
                {[
                  ['Mode', 'Deterministic demo'],
                  ['Frontend', 'React 19 · Vite · TypeScript'],
                  ['Maps', 'Leaflet · CARTO dark · OSM'],
                  ['Persistence', 'Browser localStorage'],
                  ['AI classifier', apiUrl ? 'FastAPI route · local fallback' : 'Local rules engine'],
                  ['Solver', apiUrl ? 'OR-Tools CP-SAT · local fallback' : 'demo-constraint-solver'],
                ].map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 text-[8.5px]">
                    <span className="text-slate-600">{label}</span>
                    <span className="text-right text-slate-400">{value}</span>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex items-start gap-2 rounded-md border border-civic-green/12 bg-civic-green/[0.025] px-2.5 py-2">
                <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-civic-green/70" />
                <p className="text-[8px] leading-relaxed text-slate-500">
                  Demo-only labelling is intentionally preserved across the product. Generated
                  figures are illustrative sample data, not production municipal records or
                  commitments.
                </p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-white/[0.055] pt-2.5">
                <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                  <Building2 className="h-2.5 w-2.5" /> {CITY.code} command scope
                </span>
                <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                  v1.0.0
                </span>
              </div>
            </div>
          </Panel>
        </div>
      </div>

      <Modal
        open={integration !== null}
        onClose={() => setIntegration(null)}
        title={content?.title ?? 'Integration setup'}
        eyebrow="Integration guide"
        description={content?.summary}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setIntegration(null)}>
              Close
            </Button>
            {content && (
              <Button
                variant="primary"
                leadingIcon={<Copy className="h-3.5 w-3.5" />}
                onClick={() =>
                  copyText(
                    `${content.env.join('\n')}\n\n${content.endpoints.join('\n')}`,
                    'Configuration',
                  )
                }
              >
                Copy configuration
              </Button>
            )}
          </>
        }
      >
        {content && (
          <div className="space-y-4 p-5">
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                  Environment
                </span>
                <button
                  onClick={() => copyText(content.env.join('\n'), 'Environment block')}
                  className="flex items-center gap-1 text-[8.5px] text-slate-500 transition hover:text-slate-300"
                >
                  <Copy className="h-2.5 w-2.5" /> Copy
                </button>
              </div>
              <pre className="overflow-x-auto rounded-lg border border-white/[0.07] bg-ink-950/70 p-3 font-mono text-[10px] leading-relaxed text-slate-400">
                {content.env.join('\n')}
              </pre>
            </div>
            <div>
              <div className="mb-2 font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                Backend surface
              </div>
              <div className="space-y-1.5">
                {content.endpoints.map((endpoint) => (
                  <div
                    key={endpoint}
                    className="rounded border border-white/[0.06] bg-white/[0.014] px-2.5 py-1.5 font-mono text-[9px] text-slate-400"
                  >
                    {endpoint}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-md border border-civic-amber/12 bg-civic-amber/[0.03] px-3 py-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.11em] text-civic-amber/70">
                <TriangleAlert className="h-2.5 w-2.5" /> Credential handling
              </div>
              <p className="mt-1.5 text-[9px] leading-relaxed text-slate-500">
                Secrets belong in the backend environment only. Never expose a Gemini key or a
                Supabase service-role key through a VITE_ variable or client bundle. This demo does
                not contain live credentials.
              </p>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={restoreOpen}
        onClose={() => setRestoreOpen(false)}
        title="Restore seed dataset?"
        eyebrow="Destructive demo action"
        description="This clears every local change in this browser and reloads the deterministic 133-report seed register."
        size="sm"
        footer={
          <>
            <Button variant="ghost" onClick={() => setRestoreOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              leadingIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                resetDemo()
                setRestoreOpen(false)
              }}
            >
              Restore seed data
            </Button>
          </>
        }
      >
        <div className="space-y-2 p-5 text-[10px] leading-relaxed text-slate-500">
          <p>The following local state will be removed:</p>
          <ul className="space-y-1">
            {[
              'Citizen-submitted reports',
              'Crew assignments and status changes',
              'Operator notes and audit events',
              'Tracked complaint IDs and read notifications',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-civic-rose/60" />
                {item}
              </li>
            ))}
          </ul>
          <p className="pt-1 text-slate-600">
            Workspace preferences and integration notes are not affected.
          </p>
        </div>
      </Modal>
    </div>
  )
}
