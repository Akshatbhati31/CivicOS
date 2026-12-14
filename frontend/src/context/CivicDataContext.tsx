import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { CheckCircle2, Info, TriangleAlert, X, XCircle } from 'lucide-react'
import { AREAS, CATEGORY_META, CITY, TEAMS } from '@/data/constants'
import { DEMO_ISSUES, DEMO_NOTIFICATIONS } from '@/data/demo'
import type {
  AiClassification,
  CivicIssue,
  IssueCategory,
  IssueNote,
  NotificationItem,
  ReportDraft,
  Severity,
} from '@/data/types'
import {
  ApiError,
  createComplaint,
  deleteComplaintAdmin,
  getComplaint,
  listComplaints,
  mapBackendComplaintToIssue,
  updateComplaint,
  type ComplaintUpdatePayload,
} from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { uid } from '@/lib/utils'

const STORAGE_KEY = 'civic-os.issues.v1'
const TRACKED_KEY = 'civic-os.tracked.v1'
const READ_KEY = 'civic-os.notifications.v1'
const AREA_KEY = 'civic-os.selected-area.v1'
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface AreaSummary {
  name: string
  ward: string
  zone: string
  totalCount: number
  openCount: number
  criticalCount: number
}

interface ToastMessage {
  id: string
  title: string
  description?: string
  tone: 'success' | 'info' | 'warning' | 'error'
}

type ToastTone = ToastMessage['tone']

interface CivicDataContextValue {
  city: typeof CITY
  teams: typeof TEAMS
  allIssues: CivicIssue[]
  issues: CivicIssue[]
  availableAreas: AreaSummary[]
  selectedArea: string | null
  setSelectedArea: (area: string | null) => void
  backendIssuesCount: number
  isLiveBackend: boolean
  notifications: NotificationItem[]
  isLoading: boolean
  isSyncing: boolean
  myIssueIds: string[]
  addCitizenReport: (
    draft: ReportDraft,
    classification: AiClassification,
  ) => Promise<CivicIssue>
  updateIssue: (
    id: string,
    updates: Partial<CivicIssue>,
    note?: Omit<IssueNote, 'id' | 'createdAt'>,
  ) => Promise<boolean>
  assignTeam: (issueId: string, teamId: string, author?: string) => Promise<boolean>
  addNote: (issueId: string, message: string, author?: string) => void
  deleteIssue: (id: string) => Promise<boolean>
  lookupComplaint: (identifier: string) => Promise<CivicIssue | null>
  syncComplaints: () => Promise<void>
  markNotificationRead: (id: string) => void
  markAllNotificationsRead: () => void
  resetDemo: () => void
  refreshDemo: () => void
  notify: (input: { title: string; description?: string; tone?: ToastTone }) => void
}

const CivicDataContext = createContext<CivicDataContextValue | null>(null)

function readIssues(): CivicIssue[] {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY)
    if (!stored) return DEMO_ISSUES
    const parsed = JSON.parse(stored) as CivicIssue[]
    return Array.isArray(parsed) && parsed.length ? parsed : DEMO_ISSUES
  } catch {
    return DEMO_ISSUES
  }
}

function readTracked(): string[] {
  try {
    const stored = window.localStorage.getItem(TRACKED_KEY)
    return stored ? (JSON.parse(stored) as string[]) : []
  } catch {
    return []
  }
}

function readSelectedArea(): string | null {
  try {
    const stored = window.localStorage.getItem(AREA_KEY)
    return stored ? stored : null
  } catch {
    return null
  }
}

function readNotifications(): NotificationItem[] {
  try {
    const stored = window.localStorage.getItem(READ_KEY)
    if (!stored) return DEMO_NOTIFICATIONS
    const ids = JSON.parse(stored) as string[]
    return DEMO_NOTIFICATIONS.map((notification) => ({
      ...notification,
      read: notification.read || ids.includes(notification.id),
    }))
  } catch {
    return DEMO_NOTIFICATIONS
  }
}

function severityFromClassification(classification: AiClassification): {
  severity: Severity
  severityScore: number
} {
  const severity = classification.severity
  const score = Math.round(
    severity === 'critical' ? 92 : severity === 'high' ? 78 : severity === 'medium' ? 58 : 29,
  )
  return { severity, severityScore: score }
}

function titleFromDescription(description: string, category: IssueCategory): string {
  const first = description.trim().split(/[.!?]/)[0]?.trim()
  if (first && first.length > 8) {
    return first.length > 74
      ? `${first.slice(0, 71)}…`
      : first.charAt(0).toUpperCase() + first.slice(1)
  }
  return `${CATEGORY_META[category].label} reported by citizen`
}

function computeDraftMetrics(draft: ReportDraft, classification: AiClassification) {
  const area = AREAS.find((entry) => entry.name === draft.area) ?? AREAS[0]
  const meta = CATEGORY_META[draft.category]
  const { severity, severityScore } = severityFromClassification(classification)
  const severityFactor = { critical: 1.55, high: 1.25, medium: 0.95, low: 0.68 }[severity]
  const cost =
    Math.round((((meta.costRange[0] + meta.costRange[1]) / 2) * severityFactor) / 5000) * 5000
  const hours = Math.round(((meta.hourRange[0] + meta.hourRange[1]) / 2) * severityFactor)
  const affectedBase = { critical: 22000, high: 9000, medium: 2800, low: 500 }[severity]
  const affectedPeople = Math.round(affectedBase * area.density)
  const slaHours = { critical: 6, high: 24, medium: 48, low: 96 }[severity]
  const lat = draft.lat ?? area.lat + (Math.random() - 0.5) * 0.006
  const lng = draft.lng ?? area.lng + (Math.random() - 0.5) * 0.006
  return { area, meta, severity, severityScore, cost, hours, affectedPeople, slaHours, lat, lng }
}

function buildCitizenIssue(draft: ReportDraft, classification: AiClassification): CivicIssue {
  const now = new Date()
  const { area, meta, severity, severityScore, cost, hours, affectedPeople, slaHours, lat, lng } =
    computeDraftMetrics(draft, classification)
  const safetyRisk = classification.safetyRisk
  const issueId = `CIV-${Math.floor(3000 + Math.random() * 6000)}`
  const tags = [...classification.signals, 'citizen submitted']

  return {
    id: issueId,
    title: titleFromDescription(draft.description, draft.category),
    description: draft.description,
    category: draft.category,
    severity,
    status: 'Reported',
    reportedAt: now.toISOString(),
    updatedAt: now.toISOString(),
    location: {
      lat,
      lng,
      address: draft.address || `${area.name}, ${CITY.name}`,
      area: area.name,
      ward: area.ward,
      zone: area.zone,
    },
    reporter: {
      name: draft.reporterName || 'Citizen reporter',
      type: 'Citizen',
    },
    ai: {
      severityScore,
      confidence: classification.confidence,
      classification: classification.summary,
      analysis: `${classification.summary} ${
        classification.source === 'gemini'
          ? 'Classified via Gemini structured inference.'
          : 'This is a deterministic demo-mode classification derived from report content and category signals.'
      } A city operator must verify the assessment before dispatch.`,
      tags,
      evidence: [
        `Report text matched ${classification.signals.length} category signals`,
        `Provisional severity ${severityScore}/100`,
        classification.imageName ? 'Attached field image analysed' : 'No image attached',
      ],
      predicted: true,
    },
    impact: {
      safetyRisk,
      affectedPeople,
      exposure: 'Citizen-submitted location',
    },
    estimate: {
      cost,
      hours,
      crewType: classification.suggestedCrew,
      slaHours,
    },
    image: draft.imageDataUrl || meta.imageA,
    notes: [
      {
        id: uid('note'),
        author: 'URBANTIQ Assistant',
        message: `Report received and provisionally classified as ${CATEGORY_META[draft.category].label.toLowerCase()}. Requires operator verification.`,
        createdAt: now.toISOString(),
        kind: 'ai',
      },
    ],
    source: 'citizen',
  }
}

export function CivicDataProvider({ children }: { children: ReactNode }) {
  const { apiUrl, token, user, isAuthenticated, databaseReady, refreshBackendStatus } = useAuth()
  const [localIssues, setLocalIssues] = useState<CivicIssue[]>(readIssues)
  const [backendIssues, setBackendIssues] = useState<CivicIssue[]>([])
  const [notifications, setNotifications] = useState<NotificationItem[]>(readNotifications)
  const [myIssueIds, setMyIssueIds] = useState<string[]>(readTracked)
  const [selectedAreaState, setSelectedAreaState] = useState<string | null>(readSelectedArea)
  const [isLoading, setIsLoading] = useState(true)
  const [isSyncing, setIsSyncing] = useState(false)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  const isLiveBackend = Boolean(apiUrl && token && isAuthenticated && databaseReady)

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 520)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(localIssues))
    } catch {
      // Storage can fail in private browsing or when the image payload is too large.
    }
  }, [localIssues])

  useEffect(() => {
    try {
      window.localStorage.setItem(TRACKED_KEY, JSON.stringify(myIssueIds))
    } catch {
      // Non-critical demo persistence.
    }
  }, [myIssueIds])

  useEffect(() => {
    try {
      const read = notifications.filter((item) => item.read).map((item) => item.id)
      window.localStorage.setItem(READ_KEY, JSON.stringify(read))
    } catch {
      // Non-critical demo persistence.
    }
  }, [notifications])

  const notify = useCallback(
    ({
      title,
      description,
      tone = 'info',
    }: {
      title: string
      description?: string
      tone?: ToastTone
    }) => {
      const id = uid('toast')
      setToasts((current) => [...current.slice(-3), { id, title, description, tone }])
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, 4600)
    },
    [],
  )

  const syncComplaints = useCallback(async () => {
    if (!apiUrl || !token || !isAuthenticated) {
      setBackendIssues([])
      return
    }
    setIsSyncing(true)
    try {
      const page = await listComplaints(token, { page: 1, page_size: 100 })
      const mapped = page.items.map(mapBackendComplaintToIssue)
      setBackendIssues(mapped)
      if (user?.role === 'citizen') {
        setMyIssueIds((current) => {
          const merged = new Set([...mapped.map((item) => item.id), ...current])
          return [...merged]
        })
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 503) {
        setBackendIssues([])
      }
    } finally {
      setIsSyncing(false)
    }
  }, [apiUrl, token, isAuthenticated, user?.role])

  useEffect(() => {
    if (isAuthenticated && databaseReady) {
      void syncComplaints()
    } else {
      setBackendIssues([])
    }
  }, [isAuthenticated, databaseReady, syncComplaints])

  const allIssues = useMemo(() => {
    if (!backendIssues.length) return localIssues
    const backendRefs = new Set(backendIssues.map((item) => item.id))
    return [...backendIssues, ...localIssues.filter((item) => !backendRefs.has(item.id))]
  }, [backendIssues, localIssues])

  const availableAreas = useMemo<AreaSummary[]>(() => {
    const map = new Map<string, AreaSummary>()
    for (const issue of allIssues) {
      const areaName = issue.location.area?.trim()
      if (!areaName) continue
      const existing = map.get(areaName)
      const isOpen = issue.status !== 'Resolved'
      const isCritical = isOpen && issue.severity === 'critical'
      if (existing) {
        existing.totalCount += 1
        if (isOpen) existing.openCount += 1
        if (isCritical) existing.criticalCount += 1
      } else {
        map.set(areaName, {
          name: areaName,
          ward: issue.location.ward || 'Ward —',
          zone: issue.location.zone || 'Metro',
          totalCount: 1,
          openCount: isOpen ? 1 : 0,
          criticalCount: isCritical ? 1 : 0,
        })
      }
    }
    return [...map.values()].sort(
      (a, b) => b.openCount - a.openCount || b.totalCount - a.totalCount || a.name.localeCompare(b.name),
    )
  }, [allIssues])

  const selectedArea = useMemo(() => {
    if (!selectedAreaState) return null
    return availableAreas.some((area) => area.name === selectedAreaState) ? selectedAreaState : null
  }, [selectedAreaState, availableAreas])

  const setSelectedArea = useCallback((area: string | null) => {
    setSelectedAreaState(area)
    try {
      if (area) {
        window.localStorage.setItem(AREA_KEY, area)
      } else {
        window.localStorage.removeItem(AREA_KEY)
      }
    } catch {
      // Non-critical preference persistence.
    }
  }, [])

  const issues = useMemo(() => {
    if (!selectedArea) return allIssues
    return allIssues.filter((issue) => issue.location.area === selectedArea)
  }, [allIssues, selectedArea])

  const addCitizenReport = useCallback(
    async (draft: ReportDraft, classification: AiClassification): Promise<CivicIssue> => {
      if (apiUrl && token && isAuthenticated && databaseReady) {
        const { area, severity, severityScore, cost, hours, affectedPeople, slaHours, lat, lng } =
          computeDraftMetrics(draft, classification)
        try {
          const created = await createComplaint(token, {
            title: titleFromDescription(draft.description, draft.category),
            description: draft.description,
            category: draft.category,
            severity,
            location: {
              area: area.name,
              address: draft.address || `${area.name}, ${CITY.name}`,
              ward: area.ward,
              latitude: lat,
              longitude: lng,
            },
            estimated_cost: cost,
            estimated_hours: hours,
            sla_hours: slaHours,
            crew_type: classification.suggestedCrew,
            safety_risk: classification.safetyRisk,
            affected_people: affectedPeople,
            ai_metadata: {
              severityScore,
              confidence: classification.confidence,
              classification: classification.summary,
              analysis: classification.summary,
              tags: [...classification.signals, 'citizen submitted'],
              evidence: classification.signals,
              source: classification.source,
              predicted: true,
            },
            images:
              draft.imageDataUrl && draft.imageDataUrl.length < 2000
                ? [{ url: draft.imageDataUrl, caption: draft.imageName ?? 'Field photo' }]
                : [],
          })
          const mapped = mapBackendComplaintToIssue(created)
          if (draft.imageDataUrl && mapped.image.startsWith('/captures/')) {
            mapped.image = draft.imageDataUrl
          }
          setBackendIssues((current) => [mapped, ...current])
          setMyIssueIds((current) => [mapped.id, ...current.filter((id) => id !== mapped.id)])
          notify({
            title: 'Report persisted to database',
            description: `${mapped.id} saved in PostgreSQL and queued for operator triage.`,
            tone: 'success',
          })
          return mapped
        } catch (error) {
          if (error instanceof ApiError && error.status !== 503 && error.status !== 0) {
            notify({
              title: 'Could not save report',
              description: error.detail,
              tone: 'error',
            })
            throw error
          }
          notify({
            title: 'Database unavailable',
            description: 'Saving report locally in demo storage.',
            tone: 'warning',
          })
        }
      }

      const issue = buildCitizenIssue(draft, classification)
      setLocalIssues((current) => [issue, ...current])
      setMyIssueIds((current) => [issue.id, ...current])
      notify({
        title: 'Report submitted',
        description: `${issue.id} has been created locally and queued for verification.`,
        tone: 'success',
      })
      return issue
    },
    [apiUrl, token, isAuthenticated, databaseReady, notify],
  )

  const updateIssue = useCallback(
    async (
      id: string,
      updates: Partial<CivicIssue>,
      note?: Omit<IssueNote, 'id' | 'createdAt'>,
    ): Promise<boolean> => {
      const existing = issues.find((item) => item.id === id)
      if (existing?.isBackend && apiUrl && token) {
        const payload: ComplaintUpdatePayload = {}
        if (updates.title !== undefined) payload.title = updates.title
        if (updates.description !== undefined) payload.description = updates.description
        if (updates.category !== undefined) payload.category = updates.category
        if (updates.severity !== undefined) payload.severity = updates.severity
        if (updates.status !== undefined) payload.status = updates.status
        if (updates.assignedTeamId !== undefined) {
          if (updates.assignedTeamId && UUID_RE.test(updates.assignedTeamId)) {
            payload.assigned_team_id = updates.assignedTeamId
          } else if (updates.assignedTeamId === null) {
            payload.assigned_team_id = null
          }
        }
        if (note?.message) {
          payload.status_note = note.message
        }
        try {
          const updated = await updateComplaint(token, existing.backendId ?? existing.id, payload)
          const mapped = mapBackendComplaintToIssue(updated)
          if (updates.assignedTeamId && !mapped.assignedTeamId) {
            mapped.assignedTeamId = updates.assignedTeamId
          }
          setBackendIssues((current) =>
            current.map((item) => (item.id === id || item.backendId === existing.backendId ? mapped : item)),
          )
          return true
        } catch (error) {
          const message =
            error instanceof ApiError ? error.detail : 'Failed to update complaint on backend.'
          notify({
            title: 'Update rejected',
            description: message,
            tone: 'error',
          })
          return false
        }
      }

      setLocalIssues((current) =>
        current.map((issue) => {
          if (issue.id !== id) return issue
          const nextDate = new Date().toISOString()
          const notes = note
            ? [
                ...issue.notes,
                {
                  ...note,
                  id: uid('note'),
                  createdAt: nextDate,
                },
              ]
            : issue.notes
          return {
            ...issue,
            ...updates,
            updatedAt: nextDate,
            resolvedAt:
              updates.status === 'Resolved'
                ? (updates.resolvedAt ?? issue.resolvedAt ?? nextDate)
                : (updates.resolvedAt ?? issue.resolvedAt),
            notes,
            ai: updates.ai ? { ...issue.ai, ...updates.ai } : issue.ai,
            estimate: updates.estimate ? { ...issue.estimate, ...updates.estimate } : issue.estimate,
          }
        }),
      )
      return true
    },
    [issues, apiUrl, token, notify],
  )

  const assignTeam = useCallback(
    async (issueId: string, teamId: string, author = 'Dispatch automation'): Promise<boolean> => {
      const team = TEAMS.find((entry) => entry.id === teamId)
      if (!team) return false

      const existing = issues.find((item) => item.id === issueId)
      if (existing?.isBackend && apiUrl && token) {
        const nextStatus =
          existing.status === 'Reported' || existing.status === 'Verified'
            ? 'Assigned'
            : existing.status
        const ok = await updateIssue(
          issueId,
          { assignedTeamId: teamId, status: nextStatus },
          {
            author,
            message: `${team.name} (${team.id}) assigned to this work order.`,
            kind: 'assignment',
          },
        )
        if (ok) {
          notify({
            title: 'Crew assigned',
            description: `${team.name} linked to ${issueId} and persisted to backend.`,
            tone: 'success',
          })
        }
        return ok
      }

      setLocalIssues((current) =>
        current.map((issue) => {
          if (issue.id !== issueId) return issue
          const nextDate = new Date().toISOString()
          const nextStatus =
            issue.status === 'Reported' || issue.status === 'Verified' ? 'Assigned' : issue.status
          return {
            ...issue,
            assignedTeamId: teamId,
            status: nextStatus,
            updatedAt: nextDate,
            notes: [
              ...issue.notes,
              {
                id: uid('note'),
                author,
                message: `${team.name} assigned to this work order.`,
                createdAt: nextDate,
                kind: 'assignment',
              },
            ],
          }
        }),
      )
      notify({
        title: 'Crew assigned',
        description: `${team.name} is now linked to ${issueId}.`,
        tone: 'success',
      })
      return true
    },
    [issues, apiUrl, token, updateIssue, notify],
  )

  const addNote = useCallback(
    (issueId: string, message: string, author = 'City administrator') => {
      const existing = issues.find((item) => item.id === issueId)
      if (existing?.isBackend) {
        setBackendIssues((current) =>
          current.map((issue) =>
            issue.id === issueId
              ? {
                  ...issue,
                  updatedAt: new Date().toISOString(),
                  notes: [
                    ...issue.notes,
                    {
                      id: uid('note'),
                      author,
                      message,
                      createdAt: new Date().toISOString(),
                      kind: 'note',
                    },
                  ],
                }
              : issue,
          ),
        )
        notify({
          title: 'Local operator note added',
          description:
            'Note added to session view. Backend audit notes persist automatically on status transitions.',
          tone: 'info',
        })
        return
      }

      setLocalIssues((current) =>
        current.map((issue) =>
          issue.id === issueId
            ? {
                ...issue,
                updatedAt: new Date().toISOString(),
                notes: [
                  ...issue.notes,
                  {
                    id: uid('note'),
                    author,
                    message,
                    createdAt: new Date().toISOString(),
                    kind: 'note',
                  },
                ],
              }
            : issue,
        ),
      )
      notify({
        title: 'Note added',
        description: 'The work order audit trail was updated.',
        tone: 'info',
      })
    },
    [issues, notify],
  )

  const deleteIssue = useCallback(
    async (id: string): Promise<boolean> => {
      const existing = issues.find((item) => item.id === id)
      if (!existing) return false
      if (existing.isBackend && apiUrl && token) {
        try {
          await deleteComplaintAdmin(token, existing.backendId ?? existing.id)
          setBackendIssues((current) => current.filter((item) => item.id !== id))
          notify({
            title: 'Complaint deleted',
            description: `${id} was removed from the PostgreSQL register.`,
            tone: 'info',
          })
          return true
        } catch (error) {
          notify({
            title: 'Delete failed',
            description:
              error instanceof ApiError ? error.detail : 'Unable to delete complaint.',
            tone: 'error',
          })
          return false
        }
      }
      setLocalIssues((current) => current.filter((item) => item.id !== id))
      notify({
        title: 'Report removed',
        description: `${id} was removed from the local register.`,
        tone: 'info',
      })
      return true
    },
    [issues, apiUrl, token, notify],
  )

  const lookupComplaint = useCallback(
    async (identifier: string): Promise<CivicIssue | null> => {
      const normalized = identifier.trim()
      if (!normalized) return null
      const localMatch = issues.find(
        (item) =>
          item.id.toLowerCase() === normalized.toLowerCase() ||
          item.backendId?.toLowerCase() === normalized.toLowerCase(),
      )
      if (localMatch) return localMatch
      if (apiUrl && token) {
        try {
          const found = await getComplaint(token, normalized)
          const mapped = mapBackendComplaintToIssue(found)
          setBackendIssues((current) => {
            if (current.some((item) => item.id === mapped.id)) return current
            return [mapped, ...current]
          })
          return mapped
        } catch {
          return null
        }
      }
      return null
    },
    [issues, apiUrl, token],
  )

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification,
      ),
    )
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) =>
      current.map((notification) => ({ ...notification, read: true })),
    )
  }, [])

  const resetDemo = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(TRACKED_KEY)
    window.localStorage.removeItem(READ_KEY)
    setLocalIssues(DEMO_ISSUES)
    setMyIssueIds([])
    setNotifications(DEMO_NOTIFICATIONS)
    notify({
      title: 'Demo dataset restored',
      description: 'All local changes were cleared and seed telemetry was reloaded.',
      tone: 'info',
    })
  }, [notify])

  const refreshDemo = useCallback(() => {
    setIsLoading(true)
    void refreshBackendStatus(true)
    if (isAuthenticated && databaseReady) {
      void syncComplaints().finally(() => {
        setIsLoading(false)
        notify({
          title: 'Telemetry & backend synced',
          description: 'Latest PostgreSQL records and system health probes loaded.',
          tone: 'success',
        })
      })
      return
    }
    window.setTimeout(() => {
      setIsLoading(false)
      notify({
        title: 'Telemetry synced',
        description: 'Latest demo city signals are now loaded.',
        tone: 'success',
      })
    }, 520)
  }, [refreshBackendStatus, isAuthenticated, databaseReady, syncComplaints, notify])

  const value = useMemo<CivicDataContextValue>(
    () => ({
      city: CITY,
      teams: TEAMS,
      allIssues,
      issues,
      availableAreas,
      selectedArea,
      setSelectedArea,
      backendIssuesCount: backendIssues.length,
      isLiveBackend,
      notifications,
      isLoading,
      isSyncing,
      myIssueIds,
      addCitizenReport,
      updateIssue,
      assignTeam,
      addNote,
      deleteIssue,
      lookupComplaint,
      syncComplaints,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemo,
      refreshDemo,
      notify,
    }),
    [
      allIssues,
      issues,
      availableAreas,
      selectedArea,
      setSelectedArea,
      backendIssues.length,
      isLiveBackend,
      notifications,
      isLoading,
      isSyncing,
      myIssueIds,
      addCitizenReport,
      updateIssue,
      assignTeam,
      addNote,
      deleteIssue,
      lookupComplaint,
      syncComplaints,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemo,
      refreshDemo,
      notify,
    ],
  )

  return (
    <CivicDataContext.Provider value={value}>
      {children}
      <ToastViewport
        toasts={toasts}
        onDismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))}
      />
    </CivicDataContext.Provider>
  )
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[]
  onDismiss: (id: string) => void
}) {
  const icons = {
    success: <CheckCircle2 className="h-4 w-4 text-civic-green" />,
    info: <Info className="h-4 w-4 text-civic-cyan" />,
    warning: <TriangleAlert className="h-4 w-4 text-civic-amber" />,
    error: <XCircle className="h-4 w-4 text-civic-rose" />,
  }
  return (
    <div className="pointer-events-none fixed bottom-5 right-5 z-[150] flex w-[340px] flex-col gap-2">
      <AnimatePresence>
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, x: 16, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 12, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-white/[0.12] bg-[#0c1522]/95 p-3.5 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] backdrop-blur-2xl"
          >
            <div className="mt-0.5">{icons[toast.tone]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-white">{toast.title}</p>
              {toast.description && (
                <p className="mt-1 text-[12.5px] leading-relaxed text-slate-300">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="mt-0.5 text-slate-500 transition hover:text-slate-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

export function useCivicData() {
  const context = useContext(CivicDataContext)
  if (!context) {
    throw new Error('useCivicData must be used inside CivicDataProvider')
  }
  return context
}
