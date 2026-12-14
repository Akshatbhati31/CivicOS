import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  Clock3,
  MapPin,
  Sparkles,
  UserRound,
  Users,
  X,
} from 'lucide-react'
import { CATEGORY_META, STATUS_META, STATUS_ORDER, TEAMS } from '@/data/constants'
import type { CivicIssue, IssueStatus } from '@/data/types'
import { useCivicData } from '@/context/CivicDataContext'
import { cn, formatDate, formatCurrency, relativeTime } from '@/lib/utils'
import { nearbyIssues } from '@/lib/intelligence'
import { SeverityPill, StatusPill } from '@/components/ui/Badge'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Button } from '@/components/ui/Button'
import { MeterBar } from '@/components/ui/ScoreRing'
import { FieldCapture } from './FieldCapture'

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

export function IssueDrawer({
  issue,
  onClose,
}: {
  issue: CivicIssue | null
  onClose: () => void
}) {
  const { issues, updateIssue, assignTeam, notify } = useCivicData()
  const [teamId, setTeamId] = useState('')

  const recommendedTeam = useMemo(() => {
    if (!issue) return ''
    return (
      TEAMS.find(
        (team) =>
          team.crewType === issue.estimate.crewType && team.status !== 'Off shift',
      )?.id ?? ''
    )
  }, [issue])

  useEffect(() => {
    if (!issue) return
    setTeamId(issue.assignedTeamId ?? recommendedTeam)
  }, [issue, recommendedTeam])

  useEffect(() => {
    if (!issue) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previous
    }
  }, [issue, onClose])

  const assignedTeam = issue?.assignedTeamId
    ? TEAMS.find((team) => team.id === issue.assignedTeamId)
    : undefined
  const related = issue ? nearbyIssues(issue, issues, 3) : []
  const nextAction = issue ? NEXT_ACTION[issue.status] : undefined
  const currentStep = issue ? STATUS_META[issue.status].step : 0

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

  return (
    <AnimatePresence>
      {issue && (
        <motion.div
          className="fixed inset-0 z-[90]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
        >
          <div
            className="absolute inset-0 bg-[#020509]/55 backdrop-blur-[1.5px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Issue ${issue.id}`}
            className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l border-white/[0.09] bg-[#0a111b]/98 shadow-[-30px_0_100px_rgba(0,0,0,0.55)]"
            initial={{ x: 40, opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 30, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-white/[0.065] px-5 py-3">
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-civic-cyan/80">
                  {issue.id}
                </span>
                <span className="h-2.5 w-px bg-white/10" />
                <span className="text-[9px] text-slate-600">
                  Updated {relativeTime(issue.updatedAt)}
                </span>
              </div>
              <button
                onClick={onClose}
                className="grid h-7 w-7 place-items-center rounded-md text-slate-500 transition hover:bg-white/[0.05] hover:text-slate-200"
                aria-label="Close issue panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="border-b border-white/[0.06] px-5 py-4">
                <div className="mb-3 flex items-center gap-2">
                  <SeverityPill severity={issue.severity} />
                  <StatusPill status={issue.status} />
                  <span className="ml-auto flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.09em] text-slate-600">
                    <CalendarClock className="h-3 w-3" />
                    {formatDate(issue.reportedAt, true)}
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CategoryIcon category={issue.category} />
                  <div>
                    <h2 className="text-[18px] font-medium leading-snug tracking-[-0.025em] text-slate-100">
                      {issue.title}
                    </h2>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] text-slate-500">
                      <MapPin className="h-3 w-3" />
                      {issue.location.address}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-b border-white/[0.06] p-4">
                <FieldCapture
                  issue={issue}
                  mode="analysis"
                  className="aspect-[16/10] w-full"
                />
              </div>

              <div className="border-b border-white/[0.06] px-5 py-4">
                <div className="mb-2 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-civic-cyan" />
                    <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-400">
                      AI assessment
                    </span>
                  </div>
                  <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.05] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-amber/70">
                    Simulated · verify
                  </span>
                </div>
                <p className="text-[11px] leading-[1.7] text-slate-400">{issue.ai.analysis}</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  <div className="rounded-md border border-white/[0.06] bg-white/[0.018] p-2">
                    <div className="label text-[8px]">Severity</div>
                    <div className="num mt-1 text-[14px] text-slate-200">
                      {issue.ai.severityScore}
                      <span className="text-[8px] text-slate-600">/100</span>
                    </div>
                  </div>
                  <div className="rounded-md border border-white/[0.06] bg-white/[0.018] p-2">
                    <div className="label text-[8px]">Confidence</div>
                    <div className="num mt-1 text-[14px] text-slate-200">{issue.ai.confidence}%</div>
                  </div>
                  <div className="rounded-md border border-white/[0.06] bg-white/[0.018] p-2">
                    <div className="label text-[8px]">Impact</div>
                    <div className="num mt-1 text-[14px] text-slate-200">
                      {issue.impact.affectedPeople > 1000
                        ? `${(issue.impact.affectedPeople / 1000).toFixed(1)}k`
                        : issue.impact.affectedPeople}
                    </div>
                  </div>
                </div>
                <p className="mt-2 text-[9.5px] leading-relaxed text-slate-600">{issue.description}</p>
              </div>

              <div className="border-b border-white/[0.06] px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="label">Work order</span>
                  <span className="num text-[10px] text-slate-400">
                    {formatCurrency(issue.estimate.cost)} est. · {issue.estimate.hours}h
                  </span>
                </div>

                <div className="mb-4 flex items-center gap-0">
                  {STATUS_ORDER.map((status, index) => (
                    <div key={status} className="flex flex-1 items-center last:flex-none">
                      <div className="flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            'grid h-4 w-4 place-items-center rounded-full border text-[7px]',
                            index + 1 <= currentStep
                              ? 'border-civic-cyan/45 bg-civic-cyan/15 text-civic-cyan'
                              : 'border-white/[0.08] bg-white/[0.02] text-slate-700',
                          )}
                        >
                          {index + 1 < currentStep ? (
                            <CheckCircle2 className="h-2.5 w-2.5" />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span
                          className={cn(
                            'whitespace-nowrap font-mono text-[6.5px] uppercase tracking-[0.05em]',
                            index + 1 <= currentStep ? 'text-slate-400' : 'text-slate-700',
                          )}
                        >
                          {status}
                        </span>
                      </div>
                      {index < STATUS_ORDER.length - 1 && (
                        <span
                          className={cn(
                            'mb-4 h-px flex-1',
                            index + 1 < currentStep ? 'bg-civic-cyan/30' : 'bg-white/[0.06]',
                          )}
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="mb-1.5 block font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
                      Assigned crew
                    </span>
                    <select
                      value={teamId}
                      onChange={(event) => {
                        setTeamId(event.target.value)
                        if (event.target.value && issue.status !== 'Resolved') {
                          assignTeam(issue.id, event.target.value)
                        }
                      }}
                      className="civic-select h-8 py-0 text-[10px]"
                      aria-label="Assign maintenance team"
                    >
                      <option value="">Unassigned</option>
                      {TEAMS.map((team) => (
                        <option key={team.id} value={team.id}>
                          {team.name} · {team.status}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div>
                    <span className="mb-1.5 block font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
                      Estimated cost
                    </span>
                    <div className="flex h-8 items-center rounded-md border border-white/[0.06] bg-white/[0.02] px-2.5">
                      <span className="num text-[11px] text-slate-300">
                        {formatCurrency(issue.estimate.cost)}
                      </span>
                    </div>
                  </div>
                </div>
                {assignedTeam && (
                  <div className="mt-2.5 flex items-center gap-2 rounded-md border border-white/[0.06] bg-white/[0.015] px-2.5 py-2">
                    <Users className="h-3 w-3 text-civic-indigo" />
                    <span className="text-[9.5px] text-slate-400">
                      {assignedTeam.name} · lead {assignedTeam.lead} · {assignedTeam.shift}
                    </span>
                    <span className="ml-auto font-mono text-[7.5px] text-slate-600">
                      {assignedTeam.utilization}% load
                    </span>
                  </div>
                )}
              </div>

              <div className="border-b border-white/[0.06] px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="label">Linked intelligence</span>
                  <Link
                    to={`/dashboard/intelligence?area=${encodeURIComponent(issue.location.area)}`}
                    className="flex items-center gap-1 text-[9px] text-civic-cyan/70 hover:text-civic-cyan"
                    onClick={onClose}
                  >
                    Open city brain <ArrowRight className="h-2.5 w-2.5" />
                  </Link>
                </div>
                <div className="rounded-md border border-civic-cyan/[0.11] bg-civic-cyan/[0.025] p-3">
                  <div className="flex items-start gap-2">
                    <BrainCircuit className="mt-0.5 h-3.5 w-3.5 shrink-0 text-civic-cyan/80" />
                    <p className="text-[10px] leading-relaxed text-slate-400">
                      {related.length
                        ? `${related.length} related ${CATEGORY_META[issue.category].label.toLowerCase()} signal${related.length > 1 ? 's were' : ' was'} detected within the same operational cluster. This report may share an underlying infrastructure cause.`
                        : 'No spatially linked reports found inside the current 30-day window. This is currently treated as an isolated defect.'}
                    </p>
                  </div>
                  {related.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {related.map((item) => (
                        <Link
                          key={item.id}
                          to={`/dashboard/reports/${item.id}`}
                          onClick={onClose}
                          className="rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-1 font-mono text-[7.5px] text-slate-500 transition hover:border-civic-cyan/20 hover:text-slate-300"
                        >
                          {item.id}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="label">Activity timeline</span>
                  <span className="font-mono text-[8px] text-slate-600">
                    {issue.notes.length} events
                  </span>
                </div>
                <div className="space-y-3">
                  {[...issue.notes].reverse().slice(0, 4).map((note, index) => (
                    <div key={note.id} className="relative flex gap-2.5">
                      {index < Math.min(issue.notes.length, 4) - 1 && (
                        <span className="absolute left-[9px] top-5 h-[calc(100%+12px)] w-px bg-white/[0.055]" />
                      )}
                      <span
                        className={cn(
                          'relative z-10 grid h-[19px] w-[19px] shrink-0 place-items-center rounded-full border',
                          note.kind === 'ai'
                            ? 'border-civic-cyan/20 bg-civic-cyan/[0.07] text-civic-cyan'
                            : 'border-white/[0.08] bg-white/[0.025] text-slate-500',
                        )}
                      >
                        {note.kind === 'ai' ? (
                          <Sparkles className="h-2.5 w-2.5" />
                        ) : note.kind === 'assignment' ? (
                          <Users className="h-2.5 w-2.5" />
                        ) : note.kind === 'status' ? (
                          <CheckCircle2 className="h-2.5 w-2.5" />
                        ) : (
                          <UserRound className="h-2.5 w-2.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9.5px] font-medium text-slate-400">
                            {note.author}
                          </span>
                          <span className="shrink-0 font-mono text-[7px] text-slate-700">
                            {relativeTime(note.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[9.5px] leading-relaxed text-slate-600">
                          {note.message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-white/[0.07] bg-[#0a111b] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[8.5px] text-slate-600">
                  <Clock3 className="h-3 w-3" />
                  SLA window {issue.estimate.slaHours}h
                </div>
                <MeterBar
                  value={issue.severity === 'critical' ? 82 : issue.severity === 'high' ? 61 : 34}
                  color={issue.severity === 'critical' ? '#FB7185' : '#38BDF8'}
                  className="w-28"
                />
              </div>
              <div className="flex items-center gap-2">
                <Link to={`/dashboard/reports/${issue.id}`} onClick={onClose} className="flex-1">
                  <Button
                    variant="secondary"
                    className="w-full"
                    trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  >
                    Open full record
                  </Button>
                </Link>
                {nextAction || issue.status === 'Verified' ? (
                  <Button variant="primary" className="flex-1" onClick={handlePrimary}>
                    {issue.status === 'Verified' ? 'Dispatch crew' : nextAction?.label}
                  </Button>
                ) : (
                  <div className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-civic-green/20 bg-civic-green/[0.06] text-[10.5px] font-medium text-civic-green">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Work order closed
                  </div>
                )}
              </div>
            </div>
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
