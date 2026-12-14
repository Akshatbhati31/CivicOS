import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Clipboard,
  Clock3,
  Download,
  MapPin,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  Wrench,
} from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { DemoTag, SeverityPill, StatusPill } from '@/components/ui/Badge'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { FieldCapture } from '@/components/issues/FieldCapture'
import { CityMap } from '@/components/map/CityMap'
import { EmptyState, PageSkeleton } from '@/components/ui/States'
import { MeterBar, ScoreRing } from '@/components/ui/ScoreRing'
import { useCivicData } from '@/context/CivicDataContext'
import { CATEGORY_META, STATUS_META, STATUS_ORDER, TEAMS } from '@/data/constants'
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
    message: 'Issue details verified by the city operations team.',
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
  const { issues, teams, isLoading, updateIssue, assignTeam, addNote, notify } = useCivicData()
  const [teamId, setTeamId] = useState('')
  const [noteDraft, setNoteDraft] = useState('')

  const issue = issues.find((entry) => entry.id === issueId)

  const recommendedTeam = useMemo(() => {
    if (!issue) return ''
    return (
      TEAMS.find(
        (team) => team.crewType === issue.estimate.crewType && team.status !== 'Off shift',
      )?.id ?? ''
    )
  }, [issue])

  useEffect(() => {
    if (!issue) return
    setTeamId(issue.assignedTeamId ?? recommendedTeam)
  }, [issue, issue?.assignedTeamId, recommendedTeam])

  const assignedTeam = issue?.assignedTeamId
    ? teams.find((team) => team.id === issue.assignedTeamId)
    : undefined
  const related = useMemo(() => (issue ? nearbyIssues(issue, issues, 4) : []), [issue, issues])
  const nextAction = issue ? NEXT_ACTION[issue.status] : undefined
  const currentStep = issue ? STATUS_META[issue.status].step : 0
  const intervalHours = issue ? (Date.now() - new Date(issue.reportedAt).getTime()) / 3_600_000 : 0
  const slaUsage = issue
    ? Math.min(100, Math.round((intervalHours / issue.estimate.slaHours) * 100))
    : 0
  const isOverdue = Boolean(issue && issue.status !== 'Resolved' && intervalHours > issue.estimate.slaHours)

  const handlePrimary = () => {
    if (!issue) return
    if (issue.status === 'Verified') {
      if (!teamId) {
        notify({
          title: 'Select a crew',
          description: 'A maintenance team is required before dispatch.',
          tone: 'warning',
        })
        return
      }
      assignTeam(issue.id, teamId)
      return
    }
    if (!nextAction) return
    updateIssue(
      issue.id,
      { status: nextAction.next },
      {
        author: 'Aditya Sharma',
        message: nextAction.message,
        kind: 'status',
      },
    )
    notify({
      title: `Status updated to ${nextAction.next}`,
      description: `${issue.id} work order was updated.`,
      tone: nextAction.next === 'Resolved' ? 'success' : 'info',
    })
  }

  const reopen = () => {
    if (!issue) return
    updateIssue(
      issue.id,
      { status: 'In Progress', resolvedAt: undefined },
      {
        author: 'Aditya Sharma',
        message: 'Work order reopened for additional inspection.',
        kind: 'status',
      },
    )
    notify({ title: 'Work order reopened', description: `${issue.id} returned to active works.`, tone: 'info' })
  }

  const copyId = async () => {
    if (!issue) return
    try {
      await navigator.clipboard.writeText(issue.id)
      notify({ title: 'Report ID copied', description: issue.id, tone: 'success' })
    } catch {
      notify({ title: 'Copy unavailable', description: 'Your browser blocked clipboard access.', tone: 'warning' })
    }
  }

  const exportRecord = () => {
    if (!issue) return
    const lines = [
      `CivicOS — Work Order Record ${issue.id}`,
      '==========================================',
      `Title: ${issue.title}`,
      `Status: ${issue.status}`,
      `Severity: ${issue.severity}`,
      `Category: ${CATEGORY_META[issue.category].label}`,
      `Reported: ${formatDate(issue.reportedAt, true)}`,
      `Updated: ${formatDate(issue.updatedAt, true)}`,
      issue.resolvedAt ? `Resolved: ${formatDate(issue.resolvedAt, true)}` : 'Resolved: —',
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
      'AI ASSESSMENT (SIMULATED DEMO)',
      issue.ai.analysis,
      `Severity score: ${issue.ai.severityScore}/100 · Confidence: ${issue.ai.confidence}%`,
      `Evidence: ${issue.ai.evidence.join('; ')}`,
      '',
      'AUDIT TRAIL',
      ...issue.notes
        .slice()
        .reverse()
        .map((note) => `${formatDate(note.createdAt, true)} · ${note.author} · ${note.message}`),
      '',
      'Demo note: deterministic sample data, not a production civic record.',
    ]
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `civicos-${issue.id}.txt`
    anchor.click()
    URL.revokeObjectURL(url)
    notify({ title: 'Record exported', description: `${issue.id} text record downloaded.`, tone: 'success' })
  }

  const submitNote = (event: React.FormEvent) => {
    event.preventDefault()
    if (!issue || !noteDraft.trim()) return
    addNote(issue.id, noteDraft.trim(), 'Aditya Sharma')
    setNoteDraft('')
  }

  if (isLoading) return <PageSkeleton />

  if (!issue) {
    return (
      <div>
        <div className="mb-5 flex items-center gap-2 text-[10px] text-slate-600">
          <Link to="/dashboard/reports" className="flex items-center gap-1.5 hover:text-slate-300">
            <ArrowLeft className="h-3 w-3" /> Civic Reports
          </Link>
          <span>/</span>
          <span className="text-slate-400">{issueId}</span>
        </div>
        <div className="panel">
          <EmptyState
            icon={<ShieldAlert className="h-4 w-4" />}
            title="Work order not found"
            description="This report ID does not exist in the current local register. It may have been reset when the demo dataset was restored."
            action={
              <Link to="/dashboard/reports">
                <Button variant="primary">Back to report register</Button>
              </Link>
            }
          />
        </div>
      </div>
    )
  }

  const resolution = resolutionHours(issue)

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-[10px] text-slate-600">
          <Link
            to="/dashboard/reports"
            className="focus-ring flex shrink-0 items-center gap-1.5 rounded transition hover:text-slate-300"
          >
            <ArrowLeft className="h-3 w-3" /> Civic Reports
          </Link>
          <span>/</span>
          <span className="truncate font-mono text-[9px] uppercase tracking-[0.1em] text-civic-cyan/75">
            {issue.id}
          </span>
          <DemoTag className="hidden sm:inline-flex" />
        </div>
        <div className="flex items-center gap-1.5">
          <IconButton
            label="Copy report ID"
            onClick={copyId}
            className="h-8 w-8 rounded-md border border-white/[0.07]"
          >
            <Clipboard className="h-3.5 w-3.5" />
          </IconButton>
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Download className="h-3.5 w-3.5" />}
            onClick={exportRecord}
          >
            Export record
          </Button>
          <Link to="/dashboard/intelligence">
            <Button variant="secondary" size="sm" leadingIcon={<BrainCircuit className="h-3.5 w-3.5" />}>
              City Brain
            </Button>
          </Link>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          <CategoryIcon category={issue.category} size="lg" className="mt-1" />
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <SeverityPill severity={issue.severity} />
              <StatusPill status={issue.status} />
              {isOverdue && (
                <span className="inline-flex h-[21px] items-center rounded-[5px] border border-civic-rose/25 bg-civic-rose/[0.08] px-1.5 font-mono text-[8px] uppercase tracking-[0.09em] text-civic-rose">
                  SLA breached
                </span>
              )}
              {issue.source === 'citizen' && (
                <span className="inline-flex h-[21px] items-center rounded-[5px] border border-civic-green/20 bg-civic-green/[0.06] px-1.5 font-mono text-[8px] uppercase tracking-[0.09em] text-civic-green">
                  Citizen submitted
                </span>
              )}
            </div>
            <h1 className="max-w-3xl text-[24px] font-medium leading-tight tracking-[-0.04em] text-slate-50">
              {issue.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <MapPin className="h-3 w-3" /> {issue.location.address}, {issue.location.area}
              </span>
              <span className="flex items-center gap-1.5">
                <CalendarClock className="h-3 w-3" /> Reported {formatDate(issue.reportedAt, true)}
              </span>
              <span className="flex items-center gap-1.5">
                <Clock3 className="h-3 w-3" /> Updated {relativeTime(issue.updatedAt)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {issue.status === 'Verified' && (
            <select
              value={teamId}
              onChange={(event) => setTeamId(event.target.value)}
              className="civic-select h-9 w-full py-0 text-[11px] sm:w-[190px]"
              aria-label="Select dispatch crew"
            >
              <option value="">Select crew</option>
              {TEAMS.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name}
                </option>
              ))}
            </select>
          )}
          {nextAction || issue.status === 'Verified' ? (
            <Button variant="primary" className="flex-1 sm:flex-none" onClick={handlePrimary}>
              {issue.status === 'Verified' ? 'Dispatch crew' : nextAction?.label}
            </Button>
          ) : (
            <div className="flex h-9 items-center gap-1.5 rounded-lg border border-civic-green/20 bg-civic-green/[0.06] px-3 text-[11px] font-medium text-civic-green">
              <CheckCircle2 className="h-3.5 w-3.5" /> Work order closed
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="space-y-4 xl:col-span-8">
          <div className="panel overflow-hidden">
            <FieldCapture issue={issue} mode="analysis" className="aspect-[16/8.2] w-full" />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.055] px-4 py-2.5">
              <div className="flex items-center gap-3 text-[9px] text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3 w-3" /> {issue.reporter.name}
                  <span className="rounded border border-white/[0.07] px-1 py-0.5 font-mono text-[6.5px] uppercase text-slate-600">
                    {issue.reporter.type}
                  </span>
                </span>
                <span className="hidden items-center gap-1.5 sm:flex">
                  <MapPin className="h-3 w-3" /> {issue.location.ward} · {issue.location.zone} zone
                </span>
              </div>
              <span className="font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-700">
                Demo capture · vision pass simulated
              </span>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Report narrative</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Citizen observation</h2>
              </div>
              <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-slate-600">
                {CATEGORY_META[issue.category].label}
              </span>
            </div>
            <div className="p-4">
              <p className="text-[11.5px] leading-[1.8] text-slate-400">{issue.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {issue.ai.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.06em] text-slate-500"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">AI assessment · demo classifier</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Classification & evidence</h2>
              </div>
              <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.05] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-amber/75">
                Simulated · verify
              </span>
            </div>
            <div className="grid gap-4 p-4 md:grid-cols-[1fr_190px]">
              <div>
                <p className="text-[11px] leading-[1.75] text-slate-400">{issue.ai.analysis}</p>
                <div className="mt-4">
                  <div className="mb-2 font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                    Evidence chain
                  </div>
                  <div className="space-y-1.5">
                    {issue.ai.evidence.map((item) => (
                      <div key={item} className="flex items-start gap-2 text-[9.5px] text-slate-500">
                        <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-civic-cyan/60" />
                        <span className="leading-relaxed">{item}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="mt-3 text-[8.5px] leading-relaxed text-slate-600">
                  Generated by the deterministic demo classifier from report content and category
                  signals. An operator must confirm severity before dispatch. Gemini structured
                  analysis is used when the backend is configured.
                </p>
              </div>
              <div className="flex items-center justify-between gap-4 rounded-lg border border-white/[0.06] bg-white/[0.018] p-3 md:flex-col md:justify-center">
                <ScoreRing
                  value={issue.ai.severityScore}
                  size={82}
                  strokeWidth={5}
                  color={issue.severity === 'critical' ? '#FB7185' : issue.severity === 'high' ? '#FBBF24' : '#38BDF8'}
                  label="Severity"
                />
                <div className="space-y-2 text-right md:w-full md:text-left">
                  <div>
                    <div className="font-mono text-[7px] uppercase tracking-[0.11em] text-slate-600">
                      Model confidence
                    </div>
                    <div className="num mt-1 text-[16px] text-slate-200">{issue.ai.confidence}%</div>
                  </div>
                  <MeterBar value={issue.ai.confidence} color="#38BDF8" />
                  <div className="flex items-center justify-between gap-2 text-[8px] text-slate-600">
                    <span>Impact radius</span>
                    <span className="num text-slate-400">{formatNumber(issue.impact.affectedPeople)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Audit trail</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">
                  Work order activity
                  <span className="ml-2 font-mono text-[8px] font-normal text-slate-600">
                    {issue.notes.length} events
                  </span>
                </h2>
              </div>
              <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
                Local demo persistence
              </span>
            </div>
            <div className="p-4">
              <div className="space-y-4">
                {[...issue.notes].reverse().map((note, index) => (
                  <div key={note.id} className="relative flex gap-3">
                    {index < issue.notes.length - 1 && (
                      <span className="absolute left-[10px] top-6 h-[calc(100%+6px)] w-px bg-white/[0.055]" />
                    )}
                    <span
                      className={cn(
                        'relative z-10 grid h-[21px] w-[21px] shrink-0 place-items-center rounded-full border',
                        note.kind === 'ai'
                          ? 'border-civic-cyan/25 bg-civic-cyan/[0.08] text-civic-cyan'
                          : note.kind === 'assignment'
                            ? 'border-civic-indigo/20 bg-civic-indigo/[0.08] text-civic-indigo'
                            : note.kind === 'status'
                              ? 'border-civic-green/20 bg-civic-green/[0.08] text-civic-green'
                              : 'border-white/[0.08] bg-white/[0.025] text-slate-500',
                      )}
                    >
                      {note.kind === 'ai' ? (
                        <Sparkles className="h-3 w-3" />
                      ) : note.kind === 'assignment' ? (
                        <Users className="h-3 w-3" />
                      ) : note.kind === 'status' ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <MessageSquarePlus className="h-3 w-3" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[10px] font-medium text-slate-300">{note.author}</span>
                        <span className="font-mono text-[7.5px] text-slate-600">
                          {formatDate(note.createdAt, true)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">{note.message}</p>
                    </div>
                  </div>
                ))}
              </div>

              <form onSubmit={submitNote} className="mt-5 border-t border-white/[0.055] pt-4">
                <label
                  htmlFor="work-order-note"
                  className="mb-1.5 block font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600"
                >
                  Add operator note
                </label>
                <div className="flex items-start gap-2">
                  <textarea
                    id="work-order-note"
                    value={noteDraft}
                    onChange={(event) => setNoteDraft(event.target.value)}
                    rows={2}
                    placeholder="Record a dispatch instruction, inspection result or resident follow-up…"
                    className="civic-input min-h-[58px] flex-1 resize-y text-[11px]"
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    size="icon"
                    aria-label="Add note"
                    disabled={!noteDraft.trim()}
                    className="h-[34px] w-[34px] shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="space-y-4 xl:col-span-4">
          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Operational envelope</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Priority & SLA</h2>
              </div>
              <ScoreRing value={priorityScore(issue)} size={47} strokeWidth={3.5} color="#FBBF24" label="Priority" />
            </div>
            <div className="p-4">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[9px] text-slate-500">SLA window · {issue.estimate.slaHours}h</span>
                <span
                  className={cn(
                    'font-mono text-[8.5px]',
                    isOverdue ? 'text-civic-rose' : 'text-slate-500',
                  )}
                >
                  {isOverdue ? 'BREACHED' : `${formatNumber(Math.max(0, issue.estimate.slaHours - intervalHours))}h remaining`}
                </span>
              </div>
              <MeterBar
                value={slaUsage}
                color={isOverdue ? '#FB7185' : slaUsage > 65 ? '#FBBF24' : '#34D399'}
              />
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  { label: 'Est. cost', value: formatCurrency(issue.estimate.cost), icon: Wrench },
                  { label: 'Est. labor', value: `${issue.estimate.hours}h`, icon: Clock3 },
                  { label: 'Crew type', value: issue.estimate.crewType, icon: Users },
                  {
                    label: 'Resolution',
                    value: resolution !== null ? `${resolution}h` : 'Open',
                    icon: CheckCircle2,
                  },
                ].map((item) => {
                  const Icon = item.icon
                  return (
                    <div
                      key={item.label}
                      className="rounded-md border border-white/[0.06] bg-white/[0.018] px-2.5 py-2"
                    >
                      <div className="flex items-center gap-1.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                        <Icon className="h-2.5 w-2.5" /> {item.label}
                      </div>
                      <div className="num mt-1 text-[12px] text-slate-300">{item.value}</div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Dispatch control</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Assigned crew</h2>
              </div>
              <span
                className={cn(
                  'h-1.5 w-1.5 rounded-full',
                  assignedTeam ? 'bg-civic-green' : 'bg-civic-amber',
                )}
              />
            </div>
            <div className="p-4">
              <label className="block">
                <span className="mb-1.5 block font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-600">
                  Maintenance team
                </span>
                <select
                  value={teamId}
                  onChange={(event) => {
                    setTeamId(event.target.value)
                    if (event.target.value) assignTeam(issue.id, event.target.value)
                  }}
                  disabled={issue.status === 'Resolved'}
                  className="civic-select h-9 py-0 text-[11px] disabled:opacity-50"
                >
                  <option value="">Unassigned</option>
                  {TEAMS.map((team) => (
                    <option key={team.id} value={team.id}>
                      {team.name} · {team.status}
                    </option>
                  ))}
                </select>
              </label>
              {assignedTeam ? (
                <div className="mt-3 rounded-md border border-civic-indigo/15 bg-civic-indigo/[0.03] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10.5px] font-medium text-slate-300">{assignedTeam.name}</span>
                    <span className="font-mono text-[7.5px] uppercase tracking-[0.08em] text-slate-600">
                      {assignedTeam.status}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1 text-[9px] text-slate-500">
                    <div className="flex justify-between">
                      <span>Crew lead</span>
                      <span className="text-slate-400">{assignedTeam.lead}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Shift</span>
                      <span className="font-mono text-slate-400">{assignedTeam.shift}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Utilisation</span>
                      <span className="num text-slate-400">{assignedTeam.utilization}%</span>
                    </div>
                  </div>
                  <MeterBar value={assignedTeam.utilization} color={assignedTeam.color} className="mt-2" />
                </div>
              ) : (
                <p className="mt-3 rounded-md border border-civic-amber/12 bg-civic-amber/[0.03] p-2.5 text-[9px] leading-relaxed text-slate-500">
                  No team is linked to this work order. Select a crew to create an auditable
                  assignment event.
                </p>
              )}

              <div className="mt-4">
                <div className="mb-2.5 font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-600">
                  Workflow
                </div>
                <div className="space-y-1.5">
                  {STATUS_ORDER.map((status, index) => {
                    const complete = index + 1 <= currentStep
                    return (
                      <div
                        key={status}
                        className={cn(
                          'flex items-center gap-2 rounded-md border px-2.5 py-1.5',
                          status === issue.status
                            ? 'border-civic-cyan/20 bg-civic-cyan/[0.04]'
                            : 'border-white/[0.05] bg-white/[0.012]',
                        )}
                      >
                        <span
                          className={cn(
                            'grid h-4 w-4 place-items-center rounded-full border font-mono text-[7px]',
                            complete
                              ? 'border-civic-cyan/35 bg-civic-cyan/10 text-civic-cyan'
                              : 'border-white/[0.08] text-slate-700',
                          )}
                        >
                          {index + 1 < currentStep ? <CheckCircle2 className="h-2.5 w-2.5" /> : index + 1}
                        </span>
                        <span className={cn('text-[9.5px]', complete ? 'text-slate-400' : 'text-slate-700')}>
                          {status}
                        </span>
                        {status === issue.status && (
                          <span className="ml-auto font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-cyan/70">
                            Current
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
                {issue.status === 'Resolved' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-3 w-full"
                    leadingIcon={<RotateCcw className="h-3 w-3" />}
                    onClick={reopen}
                  >
                    Reopen work order
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Geospatial</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Location</h2>
              </div>
              <a
                href={`https://www.openstreetmap.org/?mlat=${issue.location.lat}&mlon=${issue.location.lng}#map=17/${issue.location.lat}/${issue.location.lng}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-1 text-[8.5px] text-civic-cyan/70 hover:text-civic-cyan"
              >
                OSM <ArrowRight className="h-2.5 w-2.5" />
              </a>
            </div>
            <div className="h-[200px] border-b border-white/[0.055]">
              <CityMap
                issues={[issue, ...related]}
                selectedId={issue.id}
                fitOnMount
                initialZoom={13}
                onSelect={(next) => {
                  if (next.id !== issue.id) navigate(`/dashboard/reports/${next.id}`)
                }}
                compact
              />
            </div>
            <div className="p-4">
              <div className="text-[10.5px] leading-relaxed text-slate-300">{issue.location.address}</div>
              <div className="mt-1 text-[9px] text-slate-600">
                {issue.location.area} · {issue.location.ward} · {issue.location.zone} zone
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <div className="rounded-md border border-white/[0.06] bg-white/[0.018] px-2.5 py-2">
                  <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                    Latitude
                  </div>
                  <div className="num mt-1 text-[10px] text-slate-400">{issue.location.lat.toFixed(5)}</div>
                </div>
                <div className="rounded-md border border-white/[0.06] bg-white/[0.018] px-2.5 py-2">
                  <div className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                    Longitude
                  </div>
                  <div className="num mt-1 text-[10px] text-slate-400">{issue.location.lng.toFixed(5)}</div>
                </div>
              </div>
              <div className="mt-3 space-y-2">
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-600">Safety risk</span>
                  <span className="num text-slate-400">{issue.impact.safetyRisk}/100</span>
                </div>
                <MeterBar value={issue.impact.safetyRisk} color="#FB7185" />
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-600">Affected population</span>
                  <span className="num text-slate-400">{formatNumber(issue.impact.affectedPeople)}</span>
                </div>
                <div className="flex items-center justify-between text-[9px]">
                  <span className="text-slate-600">Exposure</span>
                  <span className="text-slate-400">{issue.impact.exposure}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="panel-header">
              <div>
                <div className="eyebrow mb-1.5">Linked intelligence</div>
                <h2 className="text-[12.5px] font-medium text-slate-200">Nearby signals</h2>
              </div>
              <Link
                to={`/dashboard/intelligence?area=${encodeURIComponent(issue.location.area)}`}
                className="text-[8.5px] text-civic-cyan/70 hover:text-civic-cyan"
              >
                City Brain
              </Link>
            </div>
            {related.length ? (
              <div className="divide-y divide-white/[0.045]">
                {related.map((item) => (
                  <Link
                    key={item.id}
                    to={`/dashboard/reports/${item.id}`}
                    className="group flex items-center gap-2.5 px-4 py-2.5 transition hover:bg-white/[0.022]"
                  >
                    <CategoryIcon category={item.category} size="xs" />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="font-mono text-[7.5px] uppercase tracking-[0.07em] text-slate-600">
                          {item.id}
                        </span>
                        <SeverityPill severity={item.severity} showDot={false} />
                      </span>
                      <span className="mt-0.5 block truncate text-[10px] text-slate-400 group-hover:text-slate-200">
                        {item.title}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-[7px] text-slate-600">
                      {(distanceMeters(issue, item) / 1000).toFixed(1)}km
                    </span>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="p-4 text-[9.5px] leading-relaxed text-slate-600">
                No spatially linked signals in the current window.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
