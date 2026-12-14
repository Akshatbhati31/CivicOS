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
import {
  DEMO_ISSUES,
  DEMO_NOTIFICATIONS,
} from '@/data/demo'
import type {
  AiClassification,
  CivicIssue,
  IssueCategory,
  IssueNote,
  NotificationItem,
  ReportDraft,
  Severity,
} from '@/data/types'
import { uid } from '@/lib/utils'

const STORAGE_KEY = 'civic-os.issues.v1'
const TRACKED_KEY = 'civic-os.tracked.v1'
const READ_KEY = 'civic-os.notifications.v1'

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
  issues: CivicIssue[]
  notifications: NotificationItem[]
  isLoading: boolean
  myIssueIds: string[]
  addCitizenReport: (draft: ReportDraft, classification: AiClassification) => CivicIssue
  updateIssue: (
    id: string,
    updates: Partial<CivicIssue>,
    note?: Omit<IssueNote, 'id' | 'createdAt'>,
  ) => void
  assignTeam: (issueId: string, teamId: string, author?: string) => void
  addNote: (issueId: string, message: string, author?: string) => void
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
    return first.length > 74 ? `${first.slice(0, 71)}…` : first.charAt(0).toUpperCase() + first.slice(1)
  }
  return `${CATEGORY_META[category].label} reported by citizen`
}

function buildCitizenIssue(draft: ReportDraft, classification: AiClassification): CivicIssue {
  const now = new Date()
  const area = AREAS.find((entry) => entry.name === draft.area) ?? AREAS[0]
  const meta = CATEGORY_META[draft.category]
  const { severity, severityScore } = severityFromClassification(classification)
  const severityFactor = { critical: 1.55, high: 1.25, medium: 0.95, low: 0.68 }[severity]
  const cost = Math.round(((meta.costRange[0] + meta.costRange[1]) / 2) * severityFactor / 5000) * 5000
  const hours = Math.round(((meta.hourRange[0] + meta.hourRange[1]) / 2) * severityFactor)
  const affectedBase = { critical: 22000, high: 9000, medium: 2800, low: 500 }[severity]
  const safetyRisk = classification.safetyRisk
  const issueId = `CIV-${Math.floor(3000 + Math.random() * 6000)}`
  const tags = [...classification.signals, 'citizen submitted']
  const lat = draft.lat ?? area.lat + (Math.random() - 0.5) * 0.006
  const lng = draft.lng ?? area.lng + (Math.random() - 0.5) * 0.006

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
      analysis: `${classification.summary} This is a demo-mode classification derived from report content and category signals. A city operator must verify the assessment before dispatch.`,
      tags,
      evidence: [
        `Report text matched ${classification.signals.length} category signals`,
        `Provisional severity ${severityScore}/100`,
        classification.imageName ? 'Attached field image analysed locally' : 'No image attached',
      ],
      predicted: true,
    },
    impact: {
      safetyRisk,
      affectedPeople: Math.round(affectedBase * area.density),
      exposure: 'Citizen-submitted location',
    },
    estimate: {
      cost,
      hours,
      crewType: classification.suggestedCrew,
      slaHours: { critical: 6, high: 24, medium: 48, low: 96 }[severity],
    },
    image: draft.imageDataUrl || meta.imageA,
    notes: [
      {
        id: uid('note'),
        author: 'CivicOS Assistant',
        message: `Report received and provisionally classified as ${CATEGORY_META[draft.category].label.toLowerCase()}. Demo inference: requires operator verification.`,
        createdAt: now.toISOString(),
        kind: 'ai',
      },
    ],
    source: 'citizen',
  }
}

export function CivicDataProvider({ children }: { children: ReactNode }) {
  const [issues, setIssues] = useState<CivicIssue[]>(readIssues)
  const [notifications, setNotifications] = useState<NotificationItem[]>(readNotifications)
  const [myIssueIds, setMyIssueIds] = useState<string[]>(readTracked)
  const [isLoading, setIsLoading] = useState(true)
  const [toasts, setToasts] = useState<ToastMessage[]>([])

  useEffect(() => {
    const timer = window.setTimeout(() => setIsLoading(false), 620)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(issues))
    } catch {
      // Storage can fail in private browsing or when the image payload is too large.
    }
  }, [issues])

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
    ({ title, description, tone = 'info' }: { title: string; description?: string; tone?: ToastTone }) => {
      const id = uid('toast')
      setToasts((current) => [...current.slice(-3), { id, title, description, tone }])
      window.setTimeout(() => {
        setToasts((current) => current.filter((toast) => toast.id !== id))
      }, 4600)
    },
    [],
  )

  const addCitizenReport = useCallback(
    (draft: ReportDraft, classification: AiClassification) => {
      const issue = buildCitizenIssue(draft, classification)
      setIssues((current) => [issue, ...current])
      setMyIssueIds((current) => [issue.id, ...current])
      notify({
        title: 'Report submitted',
        description: `${issue.id} has been created and queued for verification.`,
        tone: 'success',
      })
      return issue
    },
    [notify],
  )

  const updateIssue = useCallback(
    (
      id: string,
      updates: Partial<CivicIssue>,
      note?: Omit<IssueNote, 'id' | 'createdAt'>,
    ) => {
      setIssues((current) =>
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
    },
    [],
  )

  const assignTeam = useCallback(
    (issueId: string, teamId: string, author = 'Dispatch automation') => {
      const team = TEAMS.find((entry) => entry.id === teamId)
      if (!team) return
      setIssues((current) =>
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
    },
    [notify],
  )

  const addNote = useCallback(
    (issueId: string, message: string, author = 'City administrator') => {
      setIssues((current) =>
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
      notify({ title: 'Note added', description: 'The work order audit trail was updated.', tone: 'info' })
    },
    [notify],
  )

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((current) =>
      current.map((notification) =>
        notification.id === id ? { ...notification, read: true } : notification,
      ),
    )
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((current) => current.map((notification) => ({ ...notification, read: true })))
  }, [])

  const resetDemo = useCallback(() => {
    window.localStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(TRACKED_KEY)
    window.localStorage.removeItem(READ_KEY)
    setIssues(DEMO_ISSUES)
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
    window.setTimeout(() => {
      setIsLoading(false)
      notify({ title: 'Telemetry synced', description: 'Latest demo city signals are now loaded.', tone: 'success' })
    }, 700)
  }, [notify])

  const value = useMemo<CivicDataContextValue>(
    () => ({
      city: CITY,
      teams: TEAMS,
      issues,
      notifications,
      isLoading,
      myIssueIds,
      addCitizenReport,
      updateIssue,
      assignTeam,
      addNote,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemo,
      refreshDemo,
      notify,
    }),
    [
      addCitizenReport,
      addNote,
      assignTeam,
      isLoading,
      issues,
      markAllNotificationsRead,
      markNotificationRead,
      myIssueIds,
      notifications,
      notify,
      refreshDemo,
      resetDemo,
      updateIssue,
    ],
  )

  return (
    <CivicDataContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={(id) => setToasts((items) => items.filter((item) => item.id !== id))} />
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
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="pointer-events-auto flex items-start gap-3 rounded-lg border border-white/[0.1] bg-[#0d1622]/95 p-3.5 shadow-[0_24px_60px_-16px_rgba(0,0,0,0.8)] backdrop-blur-xl"
          >
            <div className="mt-0.5">{icons[toast.tone]}</div>
            <div className="min-w-0 flex-1">
              <p className="text-[11.5px] font-medium text-slate-100">{toast.title}</p>
              {toast.description && (
                <p className="mt-0.5 text-[10.5px] leading-relaxed text-slate-500">{toast.description}</p>
              )}
            </div>
            <button
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="mt-0.5 text-slate-600 transition hover:text-slate-300"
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
