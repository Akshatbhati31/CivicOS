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
import { useAuth } from '@/context/AuthContext'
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
  const { user } = useAuth()
  const [teamId, setTeamId] = useState('')
  const [updating, setUpdating] = useState(false)
  const actorName = user?.full_name ?? 'Aditya Sharma'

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

  const handlePrimary = async () => {
    if (!issue || updating) return
    setUpdating(true)
    try {
      if (issue.status === 'Verified') {
        if (!teamId) {
          notify({
            title: 'Select a crew',
            description: 'A maintenance team is required before dispatch.',
            tone: 'warning',
          })
          return
        }
        await assignTeam(issue.id, teamId, actorName)
        return
      }
      if (!nextAction) return
      const ok = await updateIssue(
        issue.id,
        { status: nextAction.next },
        {
          author: actorName,
          message: nextAction.message,
          kind: 'status',
        },
      )
      if (ok) {
        notify({
          title: `Status updated to ${nextAction.next}`,
          description: `${issue.id} work order was updated.`,
          tone: nextAction.next === 'Resolved' ? 'success' : 'info',
        })
      }
    } finally {
      setUpdating(false)
    }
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
            className="absolute inset-0 bg-[#141413]/25 backdrop-blur-[2px]"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label={`Issue ${issue.id}`}
            className="absolute inset-y-0 right-0 flex w-full max-w-[480px] flex-col border-l border-[#E6E4DD] bg-white text-[#141413] shadow-[-20px_0_60px_rgba(20,20,19,0.14)]"
            initial={{ x: 40, opacity: 0.7 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: 30, opacity: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#EFEDE7] px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[12px] font-semibold uppercase tracking-[0.08em] text-[#0D9488]">
                  {issue.id}
                </span>
                <span className="h-3 w-px bg-[#E6E4DD]" />
                <span className="text-[12px] text-[#78716C]">
                  Updated {relativeTime(issue.updatedAt)}
                </span>
              </div>
              <button
                onClick={onClose}
                className="grid h-8 w-8 place-items-center rounded-full text-[#78716C] transition hover:bg-[#EFEDE7] hover:text-[#141413]"
                aria-label="Close issue panel"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="border-b border-white/[0.07] px-5 py-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <SeverityPill severity={issue.severity} />
                  <StatusPill status={issue.status} />
                  <span className="ml-auto flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                    <CalendarClock className="h-3.5 w-3.5" />
                    {formatDate(issue.reportedAt, true)}
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CategoryIcon category={issue.category} />
                  <div>
                    <h2 className="font-display text-[19px] font-semibold leading-snug tracking-[-0.02em] text-white">
                      {issue.title}
                    </h2>
                    <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-slate-400">
                      <MapPin className="h-3.5 w-3.5" />
                      {issue.location.address}
                    </div>
                  </div>
                </div>
              </div>

              <div className="border-b border-white/[0.07] p-4">
                <FieldCapture
                  issue={issue}
                  mode="analysis"
                  className="aspect-[16/10] w-full"
                />
              </div>

              <div className="border-b border-white/[0.07] px-5 py-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-civic-cyan" />
                    <span className="text-[13px] font-semibold uppercase tracking-[0.08em] text-slate-200">
                      AI assessment
                    </span>
                  </div>
                  <span className="rounded-md border border-civic-amber/25 bg-civic-amber/[0.08] px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-civic-amber">
                    Verify
                  </span>
                </div>
                <p className="text-[14px] leading-[1.65] text-slate-300">{issue.ai.analysis}</p>
                <div className="mt-3.5 grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                    <div className="label text-[11px]">Severity</div>
                    <div className="num mt-1.5 text-[20px] font-bold text-white">
                      {issue.ai.severityScore}
                      <span className="text-[12px] font-normal text-slate-400">/100</span>
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                    <div className="label text-[11px]">Confidence</div>
                    <div className="num mt-1.5 text-[20px] font-bold text-white">{issue.ai.confidence}%</div>
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] p-3">
                    <div className="label text-[11px]">Impact</div>
                    <div className="num mt-1.5 text-[20px] font-bold text-white">
                      {issue.impact.affectedPeople > 1000
                        ? `${(issue.impact.affectedPeople / 1000).toFixed(1)}k`
                        : issue.impact.affectedPeople}
                    </div>
                  </div>
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-slate-400">{issue.description}</p>
              </div>

              <div className="border-b border-white/[0.07] px-5 py-4">
                <div className="mb-3.5 flex items-center justify-between">
                  <span className="label">Work order</span>
                  <span className="num text-[13px] font-semibold text-slate-200">
                    {formatCurrency(issue.estimate.cost)} est. · {issue.estimate.hours}h
                  </span>
                </div>

                <div className="mb-4 flex items-center gap-0">
                  {STATUS_ORDER.map((status, index) => (
                    <div key={status} className="flex flex-1 items-center last:flex-none">
                      <div className="flex flex-col items-center gap-1.5">
                        <span
                          className={cn(
                            'grid h-5 w-5 place-items-center rounded-full border text-[11px] font-semibold',
                            index + 1 <= currentStep
                              ? 'border-civic-cyan/50 bg-civic-cyan/20 text-civic-cyan'
                              : 'border-white/[0.1] bg-white/[0.03] text-slate-500',
                          )}
                        >
                          {index + 1 < currentStep ? (
                            <CheckCircle2 className="h-3 w-3" />
                          ) : (
                            index + 1
                          )}
                        </span>
                        <span
                          className={cn(
                            'whitespace-nowrap font-mono text-[10.5px] uppercase tracking-[0.03em]',
                            index + 1 <= currentStep ? 'text-slate-200' : 'text-slate-500',
                          )}
                        >
                          {status}
                        </span>
                      </div>
                      {index < STATUS_ORDER.length - 1 && (
                        <span
                          className={cn(
                            'mb-5 h-px flex-1',
                            index + 1 < currentStep ? 'bg-civic-cyan/40' : 'bg-white/[0.08]',
                          )}
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block">
                    <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">
                      Assigned crew
                    </span>
                    <select
                      value={teamId}
                      onChange={(event) => {
                        setTeamId(event.target.value)
                        if (event.target.value && issue.status !== 'Resolved') {
                          void assignTeam(issue.id, event.target.value, actorName)
                        }
                      }}
                      className="civic-select h-9 py-0 text-[13px]"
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
                    <span className="mb-1.5 block font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">
                      Estimated cost
                    </span>
                    <div className="flex h-9 items-center rounded-xl border border-white/[0.08] bg-white/[0.025] px-3">
                      <span className="num text-[14px] font-semibold text-white">
                        {formatCurrency(issue.estimate.cost)}
                      </span>
                    </div>
                  </div>
                </div>
                {assignedTeam && (
                  <div className="mt-3 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2.5">
                    <Users className="h-4 w-4 text-civic-indigo" />
                    <span className="text-[12.5px] text-slate-300">
                      {assignedTeam.name} · {assignedTeam.lead}
                    </span>
                    <span className="ml-auto font-mono text-[11.5px] text-slate-400">
                      {assignedTeam.utilization}% load
                    </span>
                  </div>
                )}
              </div>

              <div className="border-b border-white/[0.07] px-5 py-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="label">Linked intelligence</span>
                  <Link
                    to={`/dashboard/intelligence?area=${encodeURIComponent(issue.location.area)}`}
                    className="flex items-center gap-1 text-[12.5px] font-medium text-civic-cyan hover:text-white"
                    onClick={onClose}
                  >
                    Open city brain <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="rounded-xl border border-civic-cyan/20 bg-civic-cyan/[0.04] p-3.5">
                  <div className="flex items-start gap-2.5">
                    <BrainCircuit className="mt-0.5 h-4 w-4 shrink-0 text-civic-cyan" />
                    <p className="text-[13px] leading-relaxed text-slate-300">
                      {related.length
                        ? `${related.length} related ${CATEGORY_META[issue.category].label.toLowerCase()} signal${related.length > 1 ? 's were' : ' was'} detected within the same operational cluster.`
                        : 'No spatially linked reports found inside the current 30-day window.'}
                    </p>
                  </div>
                  {related.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {related.map((item) => (
                        <Link
                          key={item.id}
                          to={`/dashboard/reports/${item.id}`}
                          onClick={onClose}
                          className="rounded-md border border-white/[0.1] bg-white/[0.03] px-2 py-1 font-mono text-[11px] text-slate-300 transition hover:border-civic-cyan/30 hover:text-civic-cyan"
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
                  <span className="font-mono text-[11.5px] text-slate-400">
                    {issue.notes.length} events
                  </span>
                </div>
                <div className="space-y-3.5">
                  {[...issue.notes].reverse().slice(0, 4).map((note, index) => (
                    <div key={note.id} className="relative flex gap-3">
                      {index < Math.min(issue.notes.length, 4) - 1 && (
                        <span className="absolute left-[11px] top-6 h-[calc(100%+12px)] w-px bg-white/[0.07]" />
                      )}
                      <span
                        className={cn(
                          'relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-full border',
                          note.kind === 'ai'
                            ? 'border-civic-cyan/30 bg-civic-cyan/[0.1] text-civic-cyan'
                            : 'border-white/[0.1] bg-white/[0.03] text-slate-400',
                        )}
                      >
                        {note.kind === 'ai' ? (
                          <Sparkles className="h-3 w-3" />
                        ) : note.kind === 'assignment' ? (
                          <Users className="h-3 w-3" />
                        ) : note.kind === 'status' ? (
                          <CheckCircle2 className="h-3 w-3" />
                        ) : (
                          <UserRound className="h-3 w-3" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1 pb-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-medium text-slate-200">
                            {note.author}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] text-slate-500">
                            {relativeTime(note.createdAt)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12.5px] leading-relaxed text-slate-400">
                          {note.message}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#EFEDE7] bg-[#FAF9F6] p-4">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[12px] text-[#78716C]">
                  <Clock3 className="h-3.5 w-3.5" />
                  SLA window {issue.estimate.slaHours}h
                </div>
                <MeterBar
                  value={issue.severity === 'critical' ? 82 : issue.severity === 'high' ? 61 : 34}
                  color={issue.severity === 'critical' ? '#E11D48' : '#0D9488'}
                  className="w-32"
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
                  <Button
                    variant="primary"
                    className="flex-1"
                    loading={updating}
                    onClick={() => void handlePrimary()}
                  >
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
