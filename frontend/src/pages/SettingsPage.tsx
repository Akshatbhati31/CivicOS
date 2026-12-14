import { useCallback, useEffect, useState, type FormEvent } from 'react'
import {
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  UserPlus,
  Users,
} from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { AuthModal } from '@/components/auth/AuthModal'
import { ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { Panel, PanelHeader } from '@/components/ui/Panel'
import { Field, Toggle } from '@/components/ui/Form'
import { Modal } from '@/components/ui/Modal'
import { useAuth } from '@/context/AuthContext'
import { useCivicData } from '@/context/CivicDataContext'
import { CITY } from '@/data/constants'
import type { BackendUser, UserRole } from '@/data/types'
import {
  ApiError,
  createUserAdmin,
  deactivateUserAdmin,
  listUsers,
  updateUser,
} from '@/lib/api'
import { cn, formatNumber } from '@/lib/utils'

const SETTINGS_KEY = 'urbantiq.workspace-settings.v1'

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
const TIMEZONES = [
  'Asia/Kolkata',
  'UTC',
  'Asia/Dubai',
  'Europe/London',
  'Asia/Singapore',
]
const DATE_FORMATS = ['DD MMM YYYY', 'MMM DD, YYYY', 'YYYY-MM-DD']

export function SettingsPage() {
  const {
    apiUrl,
    token,
    user,
    isAuthenticated,
    backendReachable,
    databaseReady,
    authReady,
    geminiReady,
    refreshBackendStatus,
    updateApiEndpoint,
    updateProfile,
    logout,
  } = useAuth()
  const { issues, teams, isLiveBackend, syncComplaints, resetDemo, notify } =
    useCivicData()

  const [settings, setSettings] = useState<WorkspaceSettings>(() => {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY)
      if (raw) {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) }
      }
    } catch {
      // ignore storage failure
    }
    return DEFAULT_SETTINGS
  })
  const [apiDraft, setApiDraft] = useState(apiUrl ?? '')
  const [probing, setProbing] = useState(false)
  const [authModalOpen, setAuthModalOpen] = useState(false)

  const [profileName, setProfileName] = useState(
    user?.full_name ?? 'Aditya Sharma',
  )
  const [profileEmail, setProfileEmail] = useState(
    user?.email ?? 'a.sharma@urbantiq.io',
  )
  const [savingProfile, setSavingProfile] = useState(false)

  const [directory, setDirectory] = useState<BackendUser[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEmail, setNewEmail] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [newRole, setNewRole] = useState<UserRole>('operator')

  useEffect(() => {
    setApiDraft(apiUrl ?? '')
  }, [apiUrl])

  useEffect(() => {
    if (user) {
      setProfileName(user.full_name)
      setProfileEmail(user.email)
    }
  }, [user])

  const loadDirectory = useCallback(async () => {
    if (!isAuthenticated || !token || user?.role !== 'admin') return
    setLoadingUsers(true)
    try {
      const res = await listUsers(token)
      setDirectory(res.items)
    } catch {
      // ignore non-admin or unreachable
    } finally {
      setLoadingUsers(false)
    }
  }, [isAuthenticated, token, user?.role])

  useEffect(() => {
    void loadDirectory()
  }, [loadDirectory])

  const saveWorkspaceSettings = () => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
      notify({
        title: 'Preferences saved',
        description: 'Workspace and notification preferences updated locally.',
        tone: 'success',
      })
    } catch {
      notify({
        title: 'Unable to save',
        description: 'Browser localStorage is unavailable.',
        tone: 'warning',
      })
    }
  }

  const handleProbe = async () => {
    setProbing(true)
    try {
      await updateApiEndpoint((apiDraft ?? '').trim() || apiUrl || '')
      await refreshBackendStatus(true)
      notify({
        title: 'Gateway checked',
        description: 'Health and integration status updated.',
        tone: 'success',
      })
    } finally {
      setProbing(false)
    }
  }

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!isAuthenticated) {
      notify({
        title: 'Sign in required',
        description:
          'Authenticate with the FastAPI backend to update your profile.',
        tone: 'warning',
      })
      return
    }
    setSavingProfile(true)
    try {
      await updateProfile({
        full_name: profileName.trim(),
        email: profileEmail.trim(),
      })
      notify({
        title: 'Profile updated',
        description: 'Your account record has been saved.',
        tone: 'success',
      })
    } catch (err) {
      notify({
        title: 'Update failed',
        description:
          err instanceof ApiError ? err.message : 'Unable to save profile.',
        tone: 'warning',
      })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault()
    if (!token) return
    try {
      await createUserAdmin(token, {
        email: newEmail.trim(),
        password: newPassword,
        full_name: newName.trim(),
        role: newRole,
      })
      setCreateOpen(false)
      setNewName('')
      setNewEmail('')
      setNewPassword('')
      await loadDirectory()
      notify({
        title: 'User created',
        description: 'New operator account added to PostgreSQL.',
        tone: 'success',
      })
    } catch (err) {
      notify({
        title: 'User creation failed',
        description:
          err instanceof ApiError ? err.message : 'Check input values.',
        tone: 'warning',
      })
    }
  }

  const toggleUserActive = async (entry: BackendUser) => {
    if (!token) return
    try {
      if (entry.is_active) {
        await deactivateUserAdmin(token, entry.id)
      } else {
        await updateUser(token, entry.id, { is_active: true })
      }
      await loadDirectory()
    } catch (err) {
      notify({
        title: 'Status update failed',
        description:
          err instanceof ApiError ? err.message : 'Unable to change status.',
        tone: 'warning',
      })
    }
  }

  const exportWorkspaceJson = () => {
    const payload = {
      platform: 'URBANTIQ',
      exportedAt: new Date().toISOString(),
      city: CITY.name,
      source: isLiveBackend
        ? 'URBANTIQ PostgreSQL + Telemetry'
        : 'URBANTIQ deterministic demo',
      settings,
      issueCount: issues.length,
      teamCount: teams.length,
      issues,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'urbantiq-workspace-export.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="System Configuration · Platform & Access"
        title="Settings"
        description="Configure FastAPI gateway connectivity, JWT operator authentication, team access, and workspace preferences."
      />

      <ScrollBlurReveal>
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <Panel className="space-y-4 p-6">
              <PanelHeader
                title="FastAPI Gateway & Integrations"
                description="Live backend health and Gemini status"
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={handleProbe}
                    disabled={probing}
                  >
                    <RefreshCw
                      className={cn('h-3.5 w-3.5', probing && 'animate-spin')}
                    />
                    Probe
                  </Button>
                }
              />

              <Field label="API Base URL">
                <div className="flex gap-2">
                  <input
                    value={apiDraft}
                    onChange={(e) => setApiDraft(e.target.value)}
                    placeholder="http://localhost:8000"
                    className="h-10 flex-1 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 font-mono text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
                  />
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleProbe}
                    disabled={probing}
                  >
                    Apply
                  </Button>
                </div>
              </Field>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'FastAPI', ok: backendReachable },
                  { label: 'PostgreSQL', ok: databaseReady },
                  { label: 'JWT Auth', ok: authReady },
                  { label: 'Gemini AI', ok: geminiReady },
                ].map((svc) => (
                  <div
                    key={svc.label}
                    className="flex items-center justify-between rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-2.5 text-xs"
                  >
                    <span className="font-medium text-[#44403C]">
                      {svc.label}
                    </span>
                    <span
                      className={cn(
                        'h-2 w-2 rounded-full',
                        svc.ok ? 'bg-[#059669]' : 'bg-[#D4D1C7]',
                      )}
                    />
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="heading-card">Account & JWT Session</h2>
                  <p className="mt-0.5 text-xs text-[#78716C]">
                    {isAuthenticated
                      ? `Signed in as ${user?.email}`
                      : 'Demo fallback active (a.sharma@urbantiq.io)'}
                  </p>
                </div>
                {isAuthenticated ? (
                  <Button variant="secondary" size="sm" onClick={logout}>
                    Sign out
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setAuthModalOpen(true)}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Sign in / Register
                  </Button>
                )}
              </div>

              <form
                onSubmit={handleProfileSave}
                className="grid gap-4 sm:grid-cols-2"
              >
                <Field label="Full name">
                  <input
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413] focus:border-[#0D9488] focus:outline-none"
                  />
                </Field>
                <Field label="Email">
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413] focus:border-[#0D9488] focus:outline-none"
                  />
                </Field>
                <div className="flex justify-end sm:col-span-2">
                  <Button
                    type="submit"
                    variant="secondary"
                    size="sm"
                    disabled={savingProfile || !isAuthenticated}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {savingProfile ? 'Saving…' : 'Save profile'}
                  </Button>
                </div>
              </form>
            </Panel>

            {isAuthenticated && user?.role === 'admin' && (
              <Panel className="space-y-4 p-6">
                <PanelHeader
                  title="Operator Directory"
                  description="Manage FastAPI / PostgreSQL accounts"
                  action={
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => setCreateOpen(true)}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Add user
                    </Button>
                  }
                />
                {loadingUsers ? (
                  <div className="py-4 text-xs text-[#78716C]">
                    Loading directory…
                  </div>
                ) : (
                  <div className="divide-y divide-[#EFEDE7]">
                    {directory.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 py-3 text-xs"
                      >
                        <div>
                          <div className="font-medium text-[#141413]">
                            {entry.full_name}{' '}
                            <span className="ml-1 rounded-full bg-[#EFEDE7] px-2 py-0.5 font-mono text-[11px] text-[#57534E]">
                              {entry.role}
                            </span>
                          </div>
                          <div className="text-[#78716C]">{entry.email}</div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleUserActive(entry)}
                        >
                          {entry.is_active ? 'Deactivate' : 'Reactivate'}
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Panel>
            )}
          </div>

          <div className="space-y-6 lg:col-span-5">
            <Panel className="space-y-4 p-6">
              <PanelHeader
                title="Workspace Preferences"
                description="Local display and jurisdiction"
                action={
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={saveWorkspaceSettings}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Save
                  </Button>
                }
              />

              <Field label="Workspace name">
                <input
                  value={settings.workspaceName}
                  onChange={(e) =>
                    setSettings((s) => ({
                      ...s,
                      workspaceName: e.target.value,
                    }))
                  }
                  className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413] focus:border-[#0D9488] focus:outline-none"
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Timezone">
                  <select
                    value={settings.timezone}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, timezone: e.target.value }))
                    }
                    className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
                  >
                    {TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field label="Date format">
                  <select
                    value={settings.dateFormat}
                    onChange={(e) =>
                      setSettings((s) => ({ ...s, dateFormat: e.target.value }))
                    }
                    className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
                  >
                    {DATE_FORMATS.map((fmt) => (
                      <option key={fmt} value={fmt}>
                        {fmt}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              <Field label="Operator perspective">
                <select
                  value={settings.role}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, role: e.target.value }))
                  }
                  className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
                >
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </Field>
            </Panel>

            <Panel className="space-y-4 p-6">
              <h2 className="heading-card">Alert Routing</h2>
              <div className="space-y-3">
                {(
                  [
                    {
                      key: 'critical',
                      label: 'Critical severity alerts',
                      desc: 'Immediate indicator for P0 safety hazards',
                    },
                    {
                      key: 'clusterBriefings',
                      label: 'Hotspot cluster briefings',
                      desc: 'Notify when spatial clustering crosses threshold',
                    },
                    {
                      key: 'dailyDigest',
                      label: 'Daily operations digest',
                      desc: 'Morning SLA & backlog summary',
                    },
                    {
                      key: 'assignmentEmail',
                      label: 'Crew dispatch notices',
                      desc: 'Log assignment updates to field leads',
                    },
                  ] as const
                ).map((item) => (
                  <div key={item.key} className="py-1">
                    <Toggle
                      label={item.label}
                      description={item.desc}
                      checked={settings.alerts[item.key]}
                      onChange={(checked) =>
                        setSettings((s) => ({
                          ...s,
                          alerts: { ...s.alerts, [item.key]: checked },
                        }))
                      }
                    />
                  </div>
                ))}
              </div>
            </Panel>

            <Panel className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="heading-card">Dataset Controls</h2>
                  <p className="mt-0.5 text-xs text-[#78716C]">
                    {formatNumber(issues.length)} signals · {teams.length} crews
                  </p>
                </div>
                <Database className="h-4 w-4 text-[#78716C]" />
              </div>

              <div className="flex flex-wrap gap-2">
                {isLiveBackend && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void syncComplaints()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Sync database
                  </Button>
                )}
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={exportWorkspaceJson}
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </Button>
                <Button variant="ghost" size="sm" onClick={resetDemo}>
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset demo data
                </Button>
              </div>
            </Panel>
          </div>
        </div>
      </ScrollBlurReveal>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add operator account"
        description="Create a new user in PostgreSQL."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <Field label="Full name">
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413]"
            />
          </Field>
          <Field label="Email">
            <input
              required
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413]"
            />
          </Field>
          <Field label="Password">
            <input
              required
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413]"
            />
          </Field>
          <Field label="Role">
            <select
              value={newRole}
              onChange={(e) => setNewRole(e.target.value as UserRole)}
              className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413]"
            >
              <option value="operator">Operator</option>
              <option value="admin">Admin</option>
              <option value="citizen">Citizen</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              <Users className="h-3.5 w-3.5" />
              Create account
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
