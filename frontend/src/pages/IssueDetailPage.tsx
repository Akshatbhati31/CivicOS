import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clipboard,
  Download,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Users,
  Wrench,
} from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { DemoTag, LiveTag, SeverityPill, StatusPill } from '@/components/ui/Badge'
import { Panel } from '@/components/ui/Panel'
import { ScrollBlurReveal } from '@/components/motion/CinematicScroll'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { FieldCapture } from '@/components/issues/FieldCapture'
import { CityMap } from '@/components/map/CityMap'
import { Modal } from '@/components/ui/Modal'
import { EmptyState, PageSkeleton } from '@/components/ui/States'
import { MeterBar, ScoreRing } from '@/components/ui/ScoreRing'
import { useAuth } from '@/context/AuthContext'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, STATUS_ORDER } from '@/data/constants'
import type { IssueStatus } from '@/data/types'
import { distanceMeters, nearbyIssues, resolutionHours } from '@/lib/intelligence'
import {
  cn,
  formatCurrency,
  formatDate,
  formatNumber,
  priorityScore,
  relativeTime,
} from '@/lib/utils'

const NEXT_ACTION: Partial<
  Record<IssueStatus, { label: string; next: IssueStatus; message: string }>
> = {
  Reported: {
    label: 'Verify report',
    next: 'Verified',
    message: 'Issue details verified by city operations.',
  },
  Assigned: {
    label: 'Start work order',
    next: 'In Progress',
    message: 'Crew mobilised. Work order is now in progress.',
  },
  'In Progress': {
    label: 'Mark resolved',
    next: 'Resolved',
    message: 'Repair completed and verified on site. Work order closed.',
  },
}

export function IssueDetailPage() {
  const { issueId } = useParams()
  const navigate = useNavigate()
  const {
    allIssues: issues,
    teams,
    isLoading,
    updateIssue,
    assignTeam,
    addNote,
    deleteIssue,
    lookupComplaint,
    notify,
  } = useCivicData()
  const { user, isAuthenticated } = useAuth()
  const [teamId, setTeamId] = useState('')
  const [noteDraft, setNoteDraft] = useState('')
  const [updating, setUpdating] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const actorName = user?.full_name ?? 'Aditya Sharma'

  const issue = issues.find(
    (entry) => entry.id === issueId || entry.backendId === issueId,
  )

  useEffect(() => {
    if (!issue && issueId && isAuthenticated) {
      void lookupComplaint(issueId)
    }
  }, [issue, issueId, isAuthenticated, lookupComplaint])

  useEffect(() => {
    if (issue?.assignedTeamId) {
      setTeamId(issue.assignedTeamId)
    } else if (issue && teams.length > 0) {
      const preferred = teams.find(
        (t) => t.crewType === issue.estimate.crewType,
      )
      setTeamId(preferred?.id ?? teams[0].id)
    }
  }, [issue, teams])

  const assignedTeam = useMemo(
    () => teams.find((t) => t.id === issue?.assignedTeamId) ?? null,
    [teams, issue?.assignedTeamId],
  )

  const nearby = useMemo(
    () => (issue ? nearbyIssues(issue, issues, 1500).slice(0, 4) : []),
    [issue, issues],
  )

  const runNext = async () => {
    if (!issue) return
    const action = NEXT_ACTION[issue.status]
    if (!action) return
    setUpdating(true)
    try {
      await updateIssue(
        issue.id,
        { status: action.next },
        { author: actorName, message: action.message, kind: 'status' },
      )
    } finally {
      setUpdating(false)
    }
  }

  const reopen = async () => {
    if (!issue) return
    setUpdating(true)
    try {
      await updateIssue(
        issue.id,
        { status: 'In Progress', resolvedAt: undefined },
        {
          author: actorName,
          message: 'Work order reopened for follow-up inspection.',
          kind: 'status',
        },
      )
    } finally {
      setUpdating(false)
    }
  }

  const dispatchCrew = async () => {
    if (!issue || !teamId) return
    setUpdating(true)
    try {
      await assignTeam(issue.id, teamId)
    } finally {
      setUpdating(false)
    }
  }

  const handleDelete = async () => {
    if (!issue) return
    setDeleting(true)
    try {
      const ok = await deleteIssue(issue.id)
      if (ok) {
        setDeleteOpen(false)
        navigate('/dashboard/reports')
      }
    } finally {
      setDeleting(false)
    }
  }

  const copyId = async () => {
    if (!issue) return
    try {
      await navigator.clipboard.writeText(issue.id)
      notify({ title: 'Report ID copied', description: issue.id, tone: 'success' })
    } catch {
      notify({
        title: 'Copy unavailable',
        description: 'Clipboard access was blocked by the browser.',
        tone: 'warning',
      })
    }
  }

  const exportRecord = () => {
    if (!issue) return
    const lines = [
      `URBANTIQ — Work Order Record ${issue.id}`,
      '==========================================',
      `Title: ${issue.title}`,
      `Status: ${issue.status}`,
      `Severity: ${issue.severity}`,
      `Category: ${CATEGORY_META[issue.category].label}`,
      `Reported: ${formatDate(issue.reportedAt, true)}`,
      `Updated: ${formatDate(issue.updatedAt, true)}`,
      issue.resolvedAt
        ? `Resolved: ${formatDate(issue.resolvedAt, true)}`
        : 'Resolved: —',
      `Location: ${issue.location.address}, ${issue.location.area}, ${issue.location.ward}, ${issue.location.zone} zone`,
      `Coordinates: ${issue.location.lat.toFixed(5)}, ${issue.location.lng.toFixed(5)}`,
      `Reporter: ${issue.reporter.name} (${issue.reporter.type})`,
      `Assigned crew: ${assignedTeam?.name ?? 'Unassigned'}`,
      `Estimated cost: ${formatCurrency(issue.estimate.cost)} · ${issue.estimate.hours} hours`,
      `SLA window: ${issue.estimate.slaHours} hours`,
      `Priority score: ${priorityScore(issue)}`,
      '',
      'DESCRIPTION',
      issue.description,
      '',
      'AI ASSESSMENT',
      issue.ai.analysis,
      `Severity score: ${issue.ai.severityScore}/100 · Confidence: ${issue.ai.confidence}%`,
      `Evidence: ${issue.ai.evidence.join('; ')}`,
      '',
      'AUDIT TRAIL',
      ...issue.notes
        .slice()
        .reverse()
        .map(
          (note) =>
            `${formatDate(note.createdAt, true)} · ${note.author} · ${note.message}`,
        ),
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `urbantiq-${issue.id}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
    notify({
      title: 'Record exported',
      description: `${issue.id} text record downloaded.`,
      tone: 'success',
    })
  }

  const submitNote = (event: React.FormEvent) => {
    event.preventDefault()
    if (!issue || !noteDraft.trim()) return
    addNote(issue.id, noteDraft.trim(), actorName)
    setNoteDraft('')
  }

  if (isLoading) return <PageSkeleton />

  if (!issue) {
    return (
      <div className="space-y-6">
        <Link
          to="/dashboard/reports"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#141413]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Reports
        </Link>
        <EmptyState
          title="Work order not found"
          description={`No civic report matching "${issueId ?? ''}" was found in the active workspace.`}
          action={
            <Link to="/dashboard/reports">
              <Button variant="secondary" size="sm">
                Return to register
              </Button>
            </Link>
          }
        />
      </div>
    )
  }

  const nextAction = NEXT_ACTION[issue.status]
  const resHours = resolutionHours(issue)
  const isAdmin = user?.role === 'admin'

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#78716C]">
          <Link
            to="/dashboard/reports"
            className="inline-flex items-center gap-1.5 font-medium text-[#44403C] hover:text-[#0D9488]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Reports
          </Link>
          <span>/</span>
          <span className="font-mono text-[#141413]">{issue.id}</span>
          {issue.isBackend ? <LiveTag /> : <DemoTag />}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <IconButton label="Copy report ID" onClick={copyId}>
            <Clipboard className="h-3.5 w-3.5" />
          </IconButton>
          <Button variant="secondary" size="sm" onClick={exportRecord}>
            <Download className="h-3.5 w-3.5" />
            Export record
          </Button>
          {isAdmin && issue.isBackend && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDeleteOpen(true)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          )}
        </div>
      </div>

      <ScrollBlurReveal>
        <div className="border-b border-[#E6E4DD] pb-6">
          <div className="flex flex-wrap items-center gap-2.5">
            <CategoryIcon category={issue.category} size="sm" />
            <span className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#78716C]">
              {CATEGORY_META[issue.category].label}
            </span>
            <SeverityPill severity={issue.severity} />
            <StatusPill status={issue.status} />
          </div>
          <h1 className="heading-page mt-3">{issue.title}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#57534E]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
              {issue.location.address}, {issue.location.area} (
              {issue.location.ward})
            </span>
            <span>Reported {relativeTime(issue.reportedAt)}</span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-[#78716C]" />
              {formatNumber(issue.impact.affectedPeople)} residents affected
            </span>
          </div>
        </div>
      </ScrollBlurReveal>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <ScrollBlurReveal delay={0.04}>
            <Panel className="space-y-5 p-6">
              <FieldCapture issue={issue} />

              <div>
                <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] text-[#78716C]">
                  Field Description
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#292524]">
                  {issue.description}
                </p>
              </div>

              <div className="grid grid-cols-2 divide-y divide-[#EFEDE7] rounded-xl border border-[#E6E4DD] bg-[#FAF9F6] sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-3.5">
                  <div className="text-[11px] text-[#78716C]">Priority</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#141413]">
                    {priorityScore(issue)}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-[#78716C]">
                    Estimated Cost
                  </div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#141413]">
                    {formatCurrency(issue.estimate.cost)}
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-[#78716C]">Effort / SLA</div>
                  <div className="mt-1 font-mono text-lg font-semibold text-[#141413]">
                    {issue.estimate.hours}h / {issue.estimate.slaHours}h
                  </div>
                </div>
                <div className="p-3.5">
                  <div className="text-[11px] text-[#78716C]">
                    {resHours !== null ? 'Resolved In' : 'Reporter'}
                  </div>
                  <div className="mt-1 truncate text-sm font-medium text-[#141413]">
                    {resHours !== null
                      ? `${resHours.toFixed(1)}h`
                      : issue.reporter.name}
                  </div>
                </div>
              </div>
            </Panel>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.06}>
            <Panel className="p-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#0F766E]">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI Triage Assessment
                </div>
                <span className="font-mono text-xs text-[#78716C]">
                  {issue.ai.confidence}% confidence
                </span>
              </div>

              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
                <ScoreRing
                  value={issue.ai.severityScore}
                  color={
                    issue.ai.severityScore >= 80
                      ? '#E11D48'
                      : issue.ai.severityScore >= 55
                        ? '#D97706'
                        : '#0D9488'
                  }
                  size={84}
                  label="RISK"
                />
                <div className="flex-1 space-y-2.5">
                  <p className="text-sm leading-relaxed text-[#292524]">
                    {issue.ai.analysis}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {issue.ai.evidence.map((item) => (
                      <span
                        key={item}
                        className="rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3 py-1 text-xs text-[#44403C]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1">
                    <MeterBar value={issue.ai.confidence} color="#0D9488" />
                  </div>
                </div>
              </div>
            </Panel>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.08}>
            <Panel className="p-6">
              <h2 className="heading-card">Audit Trail & Field Notes</h2>
              <form onSubmit={submitNote} className="mt-4 flex gap-2">
                <input
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  placeholder="Add an operational note or inspection update…"
                  className="h-10 flex-1 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-4 text-sm text-[#141413] placeholder:text-[#78716C] focus:border-[#0D9488] focus:outline-none"
                />
                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  disabled={!noteDraft.trim()}
                >
                  <MessageSquarePlus className="h-4 w-4" />
                  Post
                </Button>
              </form>

              <div className="mt-5 divide-y divide-[#EFEDE7]">
                {issue.notes
                  .slice()
                  .reverse()
                  .map((note) => (
                    <div key={note.id} className="py-3">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-medium text-[#141413]">
                          {note.author}
                        </span>
                        <span className="font-mono text-[#78716C]">
                          {formatDate(note.createdAt, true)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#57534E]">
                        {note.message}
                      </p>
                    </div>
                  ))}
              </div>
            </Panel>
          </ScrollBlurReveal>
        </div>

        <div className="space-y-6 lg:col-span-4">
          <ScrollBlurReveal delay={0.05}>
            <Panel className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <h2 className="heading-card">Workflow</h2>
                <StatusPill status={issue.status} />
              </div>

              <div className="space-y-2">
                {STATUS_ORDER.map((stepStatus, idx) => {
                  const active = stepStatus === issue.status
                  const passed = STATUS_ORDER.indexOf(issue.status) > idx
                  return (
                    <div
                      key={stepStatus}
                      className={cn(
                        'flex items-center justify-between rounded-xl border px-3.5 py-2 text-xs',
                        active
                          ? 'border-[#0D9488]/40 bg-[#0D9488]/[0.08] font-medium text-[#0F766E]'
                          : passed
                            ? 'border-[#059669]/25 bg-[#059669]/[0.06] text-[#047857]'
                            : 'border-[#E6E4DD] bg-[#FAF9F6] text-[#78716C]',
                      )}
                    >
                      <span>{stepStatus}</span>
                      {passed && <CheckCircle2 className="h-3.5 w-3.5" />}
                    </div>
                  )
                })}
              </div>

              {nextAction && (
                <Button
                  variant="primary"
                  className="w-full"
                  disabled={updating}
                  onClick={runNext}
                >
                  <Send className="h-3.5 w-3.5" />
                  {nextAction.label}
                </Button>
              )}

              {issue.status === 'Resolved' && (
                <Button
                  variant="secondary"
                  className="w-full"
                  disabled={updating}
                  onClick={reopen}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reopen work order
                </Button>
              )}
            </Panel>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.07}>
            <Panel className="space-y-3 p-5">
              <div className="flex items-center gap-2">
                <Wrench className="h-4 w-4 text-[#78716C]" />
                <h2 className="heading-card">Crew Dispatch</h2>
              </div>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                aria-label="Select field crew"
                className="h-10 w-full rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3.5 text-xs text-[#141413] focus:border-[#0D9488] focus:outline-none"
              >
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    {team.name} · {team.status} ({team.utilization}% load)
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                className="w-full"
                disabled={updating || !teamId}
                onClick={dispatchCrew}
              >
                {assignedTeam ? 'Reassign crew' : 'Dispatch crew'}
              </Button>
            </Panel>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.09}>
            <Panel className="overflow-hidden p-0">
              <div className="border-b border-[#EFEDE7] px-5 py-3.5">
                <h2 className="heading-card">Geospatial Context</h2>
                <p className="mt-0.5 font-mono text-xs text-[#78716C]">
                  {issue.location.lat.toFixed(4)}, {issue.location.lng.toFixed(4)}
                </p>
              </div>
              <div className="p-3">
                <CityMap
                  issues={[issue, ...nearby]}
                  className="h-[220px]"
                  selectedId={issue.id}
                  onSelect={(item) => navigate(`/dashboard/reports/${item.id}`)}
                />
              </div>
              {nearby.length > 0 && (
                <div className="divide-y divide-[#EFEDE7] border-t border-[#EFEDE7] px-5 py-2">
                  {nearby.map((other) => (
                    <Link
                      key={other.id}
                      to={`/dashboard/reports/${other.id}`}
                      className="flex items-center justify-between gap-2 py-2.5 text-xs hover:text-[#0D9488]"
                    >
                      <span className="truncate text-[#292524]">
                        {other.title}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[#78716C]">
                        {Math.round(distanceMeters(issue, other))}m
                        <ArrowRight className="h-3 w-3" />
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          </ScrollBlurReveal>
        </div>
      </div>

      <Modal
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete civic complaint"
        description={`This permanently removes ${issue.id} from the database.`}
        footer={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              disabled={deleting}
              onClick={handleDelete}
            >
              {deleting ? 'Deleting…' : 'Confirm delete'}
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#44403C]">
          Are you sure you want to permanently delete{' '}
          <strong className="text-[#141413]">{issue.title}</strong>? This action
          cannot be undone.
        </p>
      </Modal>
    </div>
  )
}
