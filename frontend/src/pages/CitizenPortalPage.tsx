import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Camera,
  Check,
  CheckCircle2,
  CircleHelp,
  Clock3,
  Database,
  Edit3,
  FileSearch,
  ImagePlus,
  Loader2,
  MapPin,
  Mic,
  MicOff,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  UserRound,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { AuthModal } from '@/components/auth/AuthModal'
import {
  ScrollBlurReveal,
  ScrollProgressBar,
  SpotlightSurface,
} from '@/components/motion/CinematicScroll'
import { Button } from '@/components/ui/Button'
import { DemoTag, LiveTag, SeverityPill, StatusPill } from '@/components/ui/Badge'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Field } from '@/components/ui/Form'
import { AREAS, CATEGORY_META, CATEGORY_ORDER, CITY, STATUS_META, STATUS_ORDER } from '@/data/constants'
import type {
  AiClassification,
  CivicIssue,
  IssueCategory,
  ReportDraft,
} from '@/data/types'
import { useAuth } from '@/context/AuthContext'
import { useCivicData } from '@/context/CivicDataContext'
import { analyzeWithOptionalBackend } from '@/lib/analysis'
import { cn, formatDate, relativeTime } from '@/lib/utils'

type PortalTab = 'report' | 'track'

const PROGRESS_STEPS = [
  { number: '01', label: 'Category' },
  { number: '02', label: 'Evidence' },
  { number: '03', label: 'Analysis' },
]

const DEMO_EXAMPLE_ID = 'CIV-2520'

type RecognitionInstance = {
  lang: string
  continuous: boolean
  interimResults: boolean
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
  start: () => void
  stop: () => void
}

export function CitizenPortalPage() {
  const { allIssues: issues, city, addCitizenReport, updateIssue, lookupComplaint, myIssueIds, isLiveBackend, notify } =
    useCivicData()
  const { user, isAuthenticated, databaseReady } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'track' ? 'track' : 'report'
  const [activeTab, setActiveTab] = useState<PortalTab>(initialTab)
  const [authOpen, setAuthOpen] = useState(false)

  const switchTab = (tab: PortalTab) => {
    setActiveTab(tab)
    setSearchParams(tab === 'track' ? { tab: 'track' } : {}, { replace: true })
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-ink-950">
      <ScrollProgressBar />

      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="aurora-mesh absolute inset-0 opacity-75" />
        <div className="dot-grid absolute inset-0 opacity-[0.18] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
      </div>

      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-ink-950/[0.9] backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] max-w-[1280px] items-center justify-between px-5 lg:px-8">
          <Link to="/" aria-label="URBANTIQ home" className="focus-ring rounded">
            <Logo />
          </Link>
          <div className="flex items-center gap-3 sm:gap-4">
            <span className="hidden items-center gap-2 font-mono text-[11.5px] uppercase tracking-[0.09em] text-slate-400 md:flex">
              <MapPin className="h-3.5 w-3.5 text-civic-cyan" />
              {city.name} · Citizen channel
            </span>
            <button
              onClick={() => setAuthOpen(true)}
              className="focus-ring flex h-9 items-center gap-2 rounded-lg border border-white/[0.1] bg-white/[0.04] px-3.5 text-[13.5px] font-medium text-slate-200 transition hover:border-civic-cyan/35 hover:text-white"
            >
              {isAuthenticated && user ? (
                <>
                  <span className="h-2 w-2 rounded-full bg-civic-green shadow-[0_0_8px_#34D399]" />
                  <span className="max-w-[120px] truncate">{user.full_name}</span>
                </>
              ) : (
                <>
                  <UserRound className="h-3.5 w-3.5 text-civic-cyan" />
                  <span>{databaseReady ? 'Sign in to save' : 'Account'}</span>
                </>
              )}
            </button>
            <Link to="/dashboard">
              <Button variant="secondary" size="md">
                City dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1280px] px-5 pb-20 pt-10 lg:px-8 lg:pt-14">
        <div className="mb-9 grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-14">
          <ScrollBlurReveal className="lg:pt-3">
            <div className="eyebrow mb-3.5 flex items-center gap-2.5">
              <span className="rounded border border-civic-cyan/30 bg-civic-cyan/[0.1] px-2 py-0.5 text-civic-cyan">
                Citizen portal
              </span>
              <span className="h-px w-5 bg-civic-cyan/40" />
              Public infrastructure channel
            </div>
            <h1 className="heading-display text-[36px] font-bold leading-[1.06] text-white sm:text-[46px]">
              Every report
              <br />
              makes the city
              <br />
              <span className="bg-gradient-to-r from-white via-[#d4f2ff] to-civic-cyan bg-clip-text text-transparent">
                smarter.
              </span>
            </h1>
            <p className="mt-5 max-w-[440px] text-[15px] leading-[1.75] text-slate-300">
              Report a pothole, water leak, waste blackspot or failed streetlight. Your report becomes
              a structured signal that city teams verify, cluster and resolve.
            </p>

            <div className="mt-8 space-y-4">
              {[
                {
                  icon: Sparkles,
                  title: 'AI-assisted classification',
                  copy: 'Your description and photo are analysed via /api/analyze to route the report faster.',
                },
                {
                  icon: MapPin,
                  title: 'Precise location context',
                  copy: 'Share GPS coordinates or select the nearest area and landmark.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Transparent tracking & edits',
                  copy: 'Follow every workflow step and update details before field dispatch.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="flex gap-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-civic-cyan">
                      <Icon className="h-4 w-4" strokeWidth={1.7} />
                    </span>
                    <div>
                      <div className="text-[14.5px] font-medium text-slate-100">{item.title}</div>
                      <div className="mt-0.5 text-[13px] leading-relaxed text-slate-400">
                        {item.copy}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-8 rounded-2xl border border-white/[0.09] bg-white/[0.025] p-4.5 backdrop-blur-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Database className="h-4 w-4 text-civic-cyan" />
                  <span className="text-[14px] font-medium text-slate-100">
                    Persistence mode
                  </span>
                </div>
                {isLiveBackend ? <LiveTag label="PostgreSQL" /> : <DemoTag />}
              </div>
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-400">
                {isLiveBackend
                  ? `Signed in as ${user?.full_name}. Reports submit directly to Neon PostgreSQL via POST /api/complaints.`
                  : databaseReady
                    ? 'Backend database is ready. Sign in above to persist reports to PostgreSQL, or submit in local demo mode.'
                    : 'Running in local deterministic demo mode. Reports persist in browser localStorage.'}
              </p>
              {databaseReady && !isAuthenticated && (
                <Button
                  variant="subtle"
                  size="sm"
                  className="mt-3.5 w-full"
                  onClick={() => setAuthOpen(true)}
                  leadingIcon={<UserRound className="h-3.5 w-3.5" />}
                >
                  Sign in / Register to save to PostgreSQL
                </Button>
              )}
            </div>

            <div className="mt-4 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4.5">
              <div className="flex items-center gap-2">
                <CircleHelp className="h-4 w-4 text-slate-400" />
                <span className="text-[14px] font-medium text-slate-200">What happens next?</span>
              </div>
              <div className="mt-3 space-y-2.5">
                {[
                  'Your complaint receives a unique CIV-XXXXXX tracking ID.',
                  'City AI checks category, severity and nearby signals.',
                  'An operator verifies and dispatches the right crew.',
                ].map((step, index) => (
                  <div key={step} className="flex items-center gap-2.5 text-[12.5px] text-slate-400">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-white/[0.1] font-mono text-[11px] text-slate-300">
                      {index + 1}
                    </span>
                    {step}
                  </div>
                ))}
              </div>
            </div>
          </ScrollBlurReveal>

          <ScrollBlurReveal delay={0.08} className="min-w-0">
            <div className="mb-4 inline-flex items-center gap-1 rounded-xl border border-white/[0.09] bg-white/[0.03] p-1 backdrop-blur-md">
              <button
                onClick={() => switchTab('report')}
                className={cn(
                  'flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-medium transition',
                  activeTab === 'report'
                    ? 'bg-civic-cyan/15 text-civic-cyan shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                    : 'text-slate-400 hover:text-slate-100',
                )}
              >
                <Camera className="h-4 w-4" /> Report an issue
              </button>
              <button
                onClick={() => switchTab('track')}
                className={cn(
                  'flex h-9 items-center gap-2 rounded-lg px-4 text-[14px] font-medium transition',
                  activeTab === 'track'
                    ? 'bg-civic-cyan/15 text-civic-cyan shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                    : 'text-slate-400 hover:text-slate-100',
                )}
              >
                <FileSearch className="h-4 w-4" /> Track my reports
                {myIssueIds.length > 0 && (
                  <span className="ml-0.5 rounded bg-civic-cyan/20 px-2 py-0.5 font-mono text-[11px] text-civic-cyan">
                    {myIssueIds.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'report' ? (
              <ReportForm
                defaultReporterName={user?.full_name ?? ''}
                isLiveBackend={isLiveBackend}
                onSubmitted={(issue) => {
                  notify({
                    title: 'Report received',
                    description: `${issue.id} is now visible in your tracked reports.`,
                    tone: 'success',
                  })
                }}
                onTrack={(issueId) => {
                  switchTab('track')
                  setSearchParams({ tab: 'track', track: issueId }, { replace: true })
                }}
                addCitizenReport={addCitizenReport}
              />
            ) : (
              <TrackPanel
                issues={issues}
                myIssueIds={myIssueIds}
                initialTrackId={searchParams.get('track') ?? ''}
                lookupComplaint={lookupComplaint}
                updateIssue={updateIssue}
                isAuthenticated={isAuthenticated}
                onOpenAuth={() => setAuthOpen(true)}
              />
            )}
          </ScrollBlurReveal>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/[0.06] bg-[#060911]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-8">
          <div className="flex items-center gap-3 font-mono text-[11.5px] uppercase tracking-[0.09em] text-zinc-400">
            <span>© 2026 URBANTIQ</span>
            <span className="h-2.5 w-px bg-white/15" />
            <span>{isLiveBackend ? 'PostgreSQL channel' : 'Public infrastructure demo'}</span>
          </div>
          <Link
            to="/"
            className="flex items-center gap-1.5 text-[13px] font-medium text-slate-300 transition hover:text-civic-cyan"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to platform
          </Link>
        </div>
      </footer>

      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} redirectTo="/portal" />
    </div>
  )
}

function ReportForm({
  defaultReporterName,
  isLiveBackend,
  addCitizenReport,
  onSubmitted,
  onTrack,
}: {
  defaultReporterName: string
  isLiveBackend: boolean
  addCitizenReport: (draft: ReportDraft, classification: AiClassification) => Promise<CivicIssue>
  onSubmitted: (issue: CivicIssue) => void
  onTrack: (issueId: string) => void
}) {
  const { notify } = useCivicData()
  const [category, setCategory] = useState<IssueCategory | null>(null)
  const [description, setDescription] = useState('')
  const [area, setArea] = useState<(typeof AREAS)[number]['name']>('Koramangala')
  const [address, setAddress] = useState('')
  const [reporterName, setReporterName] = useState(defaultReporterName)
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [analysisState, setAnalysisState] = useState<'idle' | 'analyzing' | 'complete'>('idle')
  const [analysisStep, setAnalysisStep] = useState(0)
  const [classification, setClassification] = useState<AiClassification | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submittedIssue, setSubmittedIssue] = useState<CivicIssue | null>(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<{ stop: () => void } | null>(null)

  useEffect(() => {
    if (defaultReporterName && !reporterName) {
      setReporterName(defaultReporterName)
    }
  }, [defaultReporterName, reporterName])

  useEffect(() => {
    if (analysisState !== 'analyzing') return
    const interval = window.setInterval(() => {
      setAnalysisStep((step) => Math.min(step + 1, 2))
    }, 480)
    return () => window.clearInterval(interval)
  }, [analysisState])

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  const currentStep = submittedIssue
    ? 3
    : classification
      ? 3
      : category
        ? 2
        : 1

  const clearAnalysis = () => {
    if (analysisState !== 'idle') {
      setAnalysisState('idle')
      setClassification(null)
      setAnalysisStep(0)
    }
  }

  const updateCategory = (nextCategory: IssueCategory) => {
    setCategory(nextCategory)
    setError('')
    clearAnalysis()
  }

  const processFile = (selected: File) => {
    if (!selected.type.startsWith('image/')) {
      notify({
        title: 'Unsupported file',
        description: 'Upload a JPG, PNG or WebP image.',
        tone: 'warning',
      })
      return
    }
    if (selected.size > 6 * 1024 * 1024) {
      notify({
        title: 'Image too large',
        description: 'Choose an image smaller than 6 MB.',
        tone: 'warning',
      })
      return
    }
    setFile(selected)
    setError('')
    clearAnalysis()
    const reader = new FileReader()
    reader.onload = () => setImagePreview(typeof reader.result === 'string' ? reader.result : null)
    reader.readAsDataURL(selected)
  }

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0]
    if (selected) processFile(selected)
    event.target.value = ''
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    const selected = event.dataTransfer.files?.[0]
    if (selected) processFile(selected)
  }

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      notify({
        title: 'Location unavailable',
        description: 'This browser does not support geolocation.',
        tone: 'warning',
      })
      return
    }
    setIsLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const location = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
        }
        setCoords(location)
        setIsLocating(false)
        clearAnalysis()
        notify({
          title: 'Location captured',
          description: `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)} added to this report.`,
          tone: 'success',
        })
      },
      () => {
        setIsLocating(false)
        notify({
          title: 'Could not capture location',
          description: 'Enter the area and nearest landmark instead, or check browser permissions.',
          tone: 'warning',
        })
      },
      { enableHighAccuracy: true, timeout: 9000 },
    )
  }

  const startVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop()
      setIsListening(false)
      return
    }
    const speechWindow = window as unknown as {
      SpeechRecognition?: new () => RecognitionInstance
      webkitSpeechRecognition?: new () => RecognitionInstance
    }
    const Recognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition
    if (!Recognition) {
      notify({
        title: 'Voice input not supported',
        description: 'Use Chrome or Edge to dictate a report description.',
        tone: 'warning',
      })
      return
    }
    const recognition = new Recognition()
    recognition.lang = 'en-IN'
    recognition.continuous = true
    recognition.interimResults = false
    recognition.onresult = (event) => {
      const last = event.results[event.results.length - 1]
      const transcript = last?.[0]?.transcript ?? ''
      if (transcript) {
        setDescription((current) => `${current}${current ? ' ' : ''}${transcript}`.trim())
        clearAnalysis()
      }
    }
    recognition.onend = () => setIsListening(false)
    recognition.onerror = () => {
      setIsListening(false)
      notify({
        title: 'Voice capture stopped',
        description: 'Check microphone permissions and retry.',
        tone: 'warning',
      })
    }
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
    notify({
      title: 'Listening',
      description: 'Describe the issue. Tap the microphone again to stop.',
      tone: 'info',
    })
  }

  const analyze = async () => {
    if (!category) {
      setError('Select the infrastructure category that best matches your report.')
      return
    }
    if (description.trim().length < 20) {
      setError('Add at least 20 characters so the classifier has enough context.')
      return
    }
    setError('')
    setAnalysisState('analyzing')
    setAnalysisStep(0)
    setClassification(null)
    try {
      const result = await analyzeWithOptionalBackend(
        {
          category,
          description: description.trim(),
          address: address.trim(),
          area,
          lat: coords?.lat,
          lng: coords?.lng,
          reporterName: reporterName.trim() || 'Anonymous citizen',
          imageName: file?.name,
        },
        file,
      )
      setClassification(result)
      setAnalysisState('complete')
      setAnalysisStep(2)
    } catch {
      setAnalysisState('idle')
      setError('The analysis service did not respond. Please retry.')
    }
  }

  const submit = async () => {
    if (!category) {
      setError('Select a category before submitting.')
      return
    }
    if (description.trim().length < 20) {
      setError('Add a more detailed description before submitting.')
      return
    }
    if (!classification) {
      setError('Run the AI-assisted analysis before submitting.')
      return
    }
    setSubmitting(true)
    setError('')
    try {
      const issue = await addCitizenReport(
        {
          category: classification.category,
          description: description.trim(),
          address: address.trim() || `${area}, ${CITY.name}`,
          area,
          lat: coords?.lat,
          lng: coords?.lng,
          reporterName: reporterName.trim() || 'Anonymous citizen',
          imageName: file?.name,
          imageDataUrl: imagePreview ?? undefined,
        },
        classification,
      )
      setSubmittedIssue(issue)
      onSubmitted(issue)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit report.')
    } finally {
      setSubmitting(false)
    }
  }

  const resetForm = () => {
    setCategory(null)
    setDescription('')
    setAddress('')
    setReporterName(defaultReporterName)
    setCoords(null)
    setFile(null)
    setImagePreview(null)
    setClassification(null)
    setAnalysisState('idle')
    setSubmittedIssue(null)
    setError('')
  }

  if (submittedIssue) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        className="panel overflow-hidden"
      >
        <div className="border-b border-white/[0.06] bg-gradient-to-b from-civic-green/[0.08] to-transparent px-6 py-8 text-center">
          <div className="relative mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full border border-civic-green/30 bg-civic-green/[0.1]">
            <CheckCircle2 className="h-6 w-6 text-civic-green" />
            <span className="absolute inset-0 animate-ping rounded-full border border-civic-green/20" />
          </div>
          <div className="font-mono text-[11.5px] uppercase tracking-[0.12em] text-civic-green">
            {submittedIssue.isBackend ? 'Persisted to PostgreSQL' : 'Report received'}
          </div>
          <h2 className="heading-section mt-2 text-white">
            Your signal is in the queue.
          </h2>
          <p className="mx-auto mt-2 max-w-[440px] text-[14px] leading-relaxed text-zinc-300">
            URBANTIQ created a structured complaint and attached the provisional AI classification for
            operator verification.
          </p>
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex items-center justify-between rounded-xl border border-civic-cyan/25 bg-civic-cyan/[0.06] px-4 py-3.5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.1em] text-slate-400">
                Tracking ID
              </div>
              <div className="mt-1 font-mono text-[24px] font-bold tracking-[-0.02em] text-civic-cyan">
                {submittedIssue.id}
              </div>
            </div>
            <StatusPill status={submittedIssue.status} />
          </div>

          <div className="mt-4 rounded-xl border border-white/[0.08] bg-white/[0.025] p-4.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-[14.5px] font-medium text-white">
                <Sparkles className="h-4 w-4 text-civic-cyan" /> AI-assisted assessment
              </span>
              <span className="rounded-md border border-civic-amber/25 bg-civic-amber/[0.08] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.07em] text-civic-amber">
                {classification?.source === 'gemini' ? 'Gemini inference' : 'Demo rules'}
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2.5">
              <SeverityPill severity={submittedIssue.severity} />
              <span className="text-[13px] text-slate-300">
                {CATEGORY_META[submittedIssue.category].label} · {submittedIssue.ai.confidence}%
                confidence
              </span>
            </div>
            <p className="mt-3 text-[13.5px] leading-relaxed text-slate-300">
              {submittedIssue.ai.analysis}
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <Button
              variant="primary"
              size="lg"
              className="flex-1"
              onClick={() => onTrack(submittedIssue.id)}
              trailingIcon={<ArrowRight className="h-4 w-4" />}
            >
              Track this report
            </Button>
            <Button variant="secondary" size="lg" className="flex-1" onClick={resetForm}>
              Submit another report
            </Button>
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <SpotlightSurface className="overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-civic-cyan/30 bg-civic-cyan/[0.1]">
            <Send className="h-4 w-4 text-civic-cyan" />
          </span>
          <span className="heading-card">New civic report</span>
        </div>
        <div className="flex items-center gap-3">
          {isLiveBackend ? <LiveTag label="PostgreSQL" /> : <DemoTag />}
          <span className="hidden font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400 sm:inline">
            ~2 min
          </span>
        </div>
      </div>

      <div className="border-b border-white/[0.06] px-5 py-3.5">
        <div className="flex items-center gap-0">
          {PROGRESS_STEPS.map((step, index) => (
            <div key={step.number} className="flex flex-1 items-center last:flex-none">
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    'grid h-6 w-6 place-items-center rounded-full border font-mono text-[11px]',
                    index + 1 <= currentStep
                      ? 'border-civic-cyan/45 bg-civic-cyan/[0.14] text-civic-cyan'
                      : 'border-white/[0.1] text-slate-500',
                  )}
                >
                  {index + 1 < currentStep ? <Check className="h-3 w-3" /> : step.number}
                </span>
                <span
                  className={cn(
                    'text-[13px] font-medium',
                    index + 1 <= currentStep ? 'text-slate-200' : 'text-slate-500',
                  )}
                >
                  {step.label}
                </span>
              </div>
              {index < PROGRESS_STEPS.length - 1 && (
                <span
                  className={cn(
                    'mx-3 h-px flex-1',
                    index + 1 < currentStep ? 'bg-civic-cyan/40' : 'bg-white/[0.07]',
                  )}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-5 p-5 sm:p-6">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <span className="text-[12.5px] font-medium uppercase tracking-[0.09em] text-slate-300">
              What are you reporting? <span className="text-civic-cyan">*</span>
            </span>
            <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">
              Select one
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {CATEGORY_ORDER.map((item) => {
              const meta = CATEGORY_META[item]
              const selected = category === item
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => updateCategory(item)}
                  className={cn(
                    'focus-ring group rounded-xl border p-3.5 text-left transition-all duration-200',
                    selected
                      ? 'border-civic-cyan/50 bg-civic-cyan/[0.1] shadow-[0_0_24px_-12px_rgba(34,211,238,0.55)]'
                      : 'border-white/[0.08] bg-white/[0.025] hover:border-white/[0.18] hover:bg-white/[0.045]',
                  )}
                  aria-pressed={selected}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="grid h-7 w-7 place-items-center rounded-md border"
                      style={{
                        color: meta.color,
                        borderColor: selected ? `${meta.color}45` : 'rgba(148,163,184,0.16)',
                        backgroundColor: selected ? `${meta.color}18` : 'rgba(255,255,255,0.03)',
                      }}
                    >
                      <CategoryIcon
                        category={item}
                        size="xs"
                        className="h-6 w-6 border-0 bg-transparent"
                      />
                    </span>
                    {selected && <Check className="h-4 w-4 text-civic-cyan" />}
                  </div>
                  <div className="mt-2.5 text-[13.5px] font-medium leading-tight text-slate-100">
                    {meta.label}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <Field
          label="Describe the issue"
          htmlFor="issue-description"
          hint={`${description.length} characters`}
          required
        >
          <div className="relative">
            <textarea
              id="issue-description"
              value={description}
              onChange={(event) => {
                setDescription(event.target.value.slice(0, 900))
                setError('')
                clearAnalysis()
              }}
              rows={4}
              placeholder="What is damaged or unsafe? Describe size, impact and how long it has been present…"
              className="civic-input resize-none pr-12 text-[14px] leading-relaxed"
            />
            <button
              type="button"
              onClick={startVoice}
              className={cn(
                'absolute bottom-3 right-3 grid h-8 w-8 place-items-center rounded-lg border transition',
                isListening
                  ? 'border-civic-rose/45 bg-civic-rose/[0.16] text-civic-rose'
                  : 'border-white/[0.1] bg-white/[0.04] text-slate-300 hover:text-white',
              )}
              aria-label={isListening ? 'Stop voice input' : 'Describe issue by voice'}
              title="Voice input"
            >
              {isListening ? (
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <MicOff className="relative z-10 h-3.5 w-3.5" />
                  <span className="absolute inset-0 animate-ping rounded-full bg-civic-rose/25" />
                </span>
              ) : (
                <Mic className="h-4 w-4" />
              )}
            </button>
          </div>
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-slate-300">
              Photo evidence
            </span>
            <span className="text-[11.5px] text-slate-400">Optional · JPG, PNG, WebP</span>
          </div>
          {imagePreview ? (
            <div className="relative overflow-hidden rounded-xl border border-white/[0.1]">
              <img
                src={imagePreview}
                alt="Selected report evidence"
                className="h-[160px] w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
              <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-md border border-white/15 bg-black/55 px-2.5 py-1 backdrop-blur">
                <BadgeCheck className="h-3.5 w-3.5 text-civic-green" />
                <span className="max-w-[220px] truncate text-[12px] text-slate-100">
                  {file?.name}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setFile(null)
                  setImagePreview(null)
                  clearAnalysis()
                }}
                className="absolute right-2.5 top-2.5 grid h-8 w-8 place-items-center rounded-lg border border-white/20 bg-black/60 text-slate-100 backdrop-blur transition hover:bg-black/80"
                aria-label="Remove selected photo"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              onDragOver={(event) => {
                event.preventDefault()
                setIsDragging(true)
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 transition',
                isDragging
                  ? 'border-civic-cyan/55 bg-civic-cyan/[0.07]'
                  : 'border-white/[0.14] bg-white/[0.02] hover:border-civic-cyan/35',
              )}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
              }}
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl border border-white/[0.1] bg-white/[0.04] text-slate-300">
                <ImagePlus className="h-4.5 w-4.5" />
              </span>
              <span className="mt-2.5 text-[13.5px] font-medium text-slate-200">
                Drag a photo here, or <span className="text-civic-cyan">browse</span>
              </span>
              <span className="mt-1 text-[12px] text-slate-400">
                A clear image improves classification confidence.
              </span>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>
          )}
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <Field label="Area / ward" htmlFor="area">
            <select
              id="area"
              value={area}
              onChange={(event) => {
                setArea(event.target.value as (typeof AREAS)[number]['name'])
                clearAnalysis()
              }}
              className="civic-select"
            >
              {AREAS.map((entry) => (
                <option key={entry.name} value={entry.name}>
                  {entry.name} · {entry.ward}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Nearest landmark / address" htmlFor="address">
            <input
              id="address"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value)
                clearAnalysis()
              }}
              placeholder="e.g. 12th Main, near the school gate"
              className="civic-input"
            />
          </Field>
        </div>

        <div className="rounded-xl border border-white/[0.09] bg-white/[0.025] p-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid h-8 w-8 place-items-center rounded-lg border border-white/[0.09] bg-white/[0.04] text-slate-300">
                <MapPin className="h-4 w-4" />
              </span>
              <div>
                <div className="text-[13.5px] font-medium text-slate-200">Location capture</div>
                <div className="mt-0.5 font-mono text-[11.5px] text-slate-400">
                  {coords
                    ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)} · GPS`
                    : 'Share GPS or use area context'}
                </div>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={useCurrentLocation}
              loading={isLocating}
              leadingIcon={!isLocating ? <MapPin className="h-3.5 w-3.5" /> : undefined}
            >
              {coords ? 'Refresh' : 'Use my location'}
            </Button>
          </div>
          {coords && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-civic-green/25 bg-civic-green/[0.07] px-3 py-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-civic-green" />
              <span className="text-[12px] text-civic-green">
                GPS coordinates attached to this report
              </span>
            </div>
          )}
        </div>

        <Field label="Your name" htmlFor="reporter-name" hint="Optional">
          <input
            id="reporter-name"
            value={reporterName}
            onChange={(event) => setReporterName(event.target.value)}
            placeholder="Anonymous citizen"
            className="civic-input"
          />
        </Field>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-civic-rose/30 bg-civic-rose/[0.09] px-3.5 py-3">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-civic-rose" />
            <p className="text-[13px] leading-relaxed text-civic-rose">{error}</p>
          </div>
        )}

        <AnimatePresence mode="wait">
          {analysisState === 'analyzing' && (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-civic-cyan/30 bg-civic-cyan/[0.06] p-4">
                <div className="flex items-center gap-2.5">
                  <Loader2 className="h-4 w-4 animate-spin text-civic-cyan" />
                  <span className="text-[14px] font-medium text-white">
                    Analyzing civic signal…
                  </span>
                  <span className="ml-auto font-mono text-[11px] uppercase tracking-[0.08em] text-civic-cyan">
                    Triage pipeline
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {[
                    'Reading report context',
                    'Checking category & image signals',
                    'Weighting severity and safety exposure',
                  ].map((label, index) => (
                    <div key={label} className="flex items-center gap-2.5">
                      <span
                        className={cn(
                          'grid h-4 w-4 place-items-center rounded-full border',
                          analysisStep > index
                            ? 'border-civic-green/40 bg-civic-green/[0.14] text-civic-green'
                            : analysisStep === index
                              ? 'border-civic-cyan/40 bg-civic-cyan/[0.14] text-civic-cyan'
                              : 'border-white/[0.1] text-slate-600',
                        )}
                      >
                        {analysisStep > index ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : (
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                        )}
                      </span>
                      <span
                        className={cn(
                          'text-[12.5px]',
                          analysisStep >= index ? 'text-slate-200' : 'text-slate-500',
                        )}
                      >
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          )}

          {classification && analysisState === 'complete' && (
            <motion.div
              key="classification"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="rounded-xl border border-civic-cyan/30 bg-civic-cyan/[0.06] p-4">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 text-[14px] font-medium text-civic-cyan">
                    <Sparkles className="h-4 w-4" /> Signal classified
                  </span>
                  <span className="rounded-md border border-civic-amber/25 bg-civic-amber/[0.08] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.07em] text-civic-amber">
                    {classification.source === 'gemini' ? 'Gemini analysis' : 'Demo classifier'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <SeverityPill severity={classification.severity} />
                  <span className="flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[12px] text-slate-200">
                    <CategoryIcon
                      category={classification.category}
                      size="xs"
                      className="h-4 w-4 border-0 bg-transparent"
                    />
                    {CATEGORY_META[classification.category].label}
                  </span>
                  <span className="ml-auto font-mono text-[12px] text-slate-300">
                    {classification.confidence}% confidence
                  </span>
                </div>
                <p className="mt-3 text-[13.5px] leading-relaxed text-slate-200">
                  {classification.summary}
                </p>
                {classification.category !== category && (
                  <div className="mt-2.5 rounded-lg border border-civic-indigo/25 bg-civic-indigo/[0.08] px-3 py-2 text-[12px] text-civic-indigo">
                    Description signals suggest &ldquo;{CATEGORY_META[classification.category].label}
                    &rdquo; fits better than your initial category. The suggested category will be
                    used.
                  </div>
                )}
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {classification.signals.slice(0, 3).map((signal) => (
                    <span
                      key={signal}
                      className="rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-slate-300"
                    >
                      {signal}
                    </span>
                  ))}
                </div>
                <p className="mt-2.5 text-[11.5px] leading-relaxed text-slate-400">
                  {classification.notice ??
                    'Provisional inference. A city operator must verify this assessment before dispatch.'}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {analysisState === 'complete' && classification ? (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            loading={submitting}
            leadingIcon={!submitting ? <Send className="h-4 w-4" /> : undefined}
            onClick={submit}
          >
            {submitting
              ? 'Submitting report…'
              : `Submit report · ${CATEGORY_META[classification.category].label}`}
          </Button>
        ) : (
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            loading={analysisState === 'analyzing'}
            leadingIcon={analysisState !== 'analyzing' ? <Sparkles className="h-4 w-4" /> : undefined}
            onClick={analyze}
          >
            {analysisState === 'analyzing' ? 'Analyzing signal…' : 'Analyze with URBANTIQ'}
          </Button>
        )}
        <div className="-mt-1 flex items-center justify-center gap-2">
          <Upload className="h-3.5 w-3.5 text-slate-500" />
          <span className="font-mono text-[11px] uppercase tracking-[0.07em] text-slate-400">
            {isLiveBackend
              ? 'Connected to FastAPI + PostgreSQL'
              : 'POST /api/analyze with deterministic local fallback'}
          </span>
        </div>
      </div>
    </SpotlightSurface>
  )
}

function TrackPanel({
  issues,
  myIssueIds,
  initialTrackId,
  lookupComplaint,
  updateIssue,
  isAuthenticated,
  onOpenAuth,
}: {
  issues: CivicIssue[]
  myIssueIds: string[]
  initialTrackId: string
  lookupComplaint: (identifier: string) => Promise<CivicIssue | null>
  updateIssue: (
    id: string,
    updates: Partial<CivicIssue>,
  ) => Promise<boolean>
  isAuthenticated: boolean
  onOpenAuth: () => void
}) {
  const { notify } = useCivicData()
  const [query, setQuery] = useState(initialTrackId)
  const [selectedId, setSelectedId] = useState(initialTrackId)
  const [searched, setSearched] = useState(Boolean(initialTrackId))
  const [searching, setSearching] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDesc, setEditDesc] = useState('')
  const [savingEdit, setSavingEdit] = useState(false)

  const myIssues = myIssueIds
    .map((id) => issues.find((issue) => issue.id === id))
    .filter((issue): issue is CivicIssue => Boolean(issue))
  const selected = selectedId
    ? issues.find(
        (issue) =>
          issue.id.toLowerCase() === selectedId.toLowerCase() ||
          issue.backendId?.toLowerCase() === selectedId.toLowerCase(),
      )
    : undefined

  useEffect(() => {
    if (initialTrackId) {
      setQuery(initialTrackId)
      setSelectedId(initialTrackId)
      setSearched(true)
    }
  }, [initialTrackId])

  const runSearch = async () => {
    const normalized = query.trim()
    if (!normalized) return
    setSearching(true)
    const found = await lookupComplaint(normalized)
    setSelectedId(found ? found.id : normalized.toUpperCase())
    setSearched(true)
    setSearching(false)
    setEditing(false)
  }

  const startEdit = () => {
    if (!selected) return
    setEditTitle(selected.title)
    setEditDesc(selected.description)
    setEditing(true)
  }

  const saveEdit = async () => {
    if (!selected) return
    if (editTitle.trim().length < 3 || editDesc.trim().length < 10) {
      notify({
        title: 'Invalid input',
        description: 'Title must be >= 3 chars and description >= 10 chars.',
        tone: 'warning',
      })
      return
    }
    setSavingEdit(true)
    const ok = await updateIssue(selected.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
    })
    setSavingEdit(false)
    if (ok) {
      setEditing(false)
      notify({
        title: 'Report updated',
        description: `${selected.id} details were updated.`,
        tone: 'success',
      })
    }
  }

  const canCitizenEdit = Boolean(
    selected && (selected.status === 'Reported' || selected.status === 'Verified'),
  )

  return (
    <div className="space-y-5">
      <SpotlightSurface className="overflow-hidden">
        <div className="panel-header">
          <div>
            <div className="eyebrow mb-1.5">Complaint register</div>
            <h2 className="heading-card">Track your reports</h2>
          </div>
          <span className="font-mono text-[11.5px] uppercase tracking-[0.08em] text-slate-400">
            {myIssues.length} tracked
          </span>
        </div>
        <div className="p-5">
          <div className="flex gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void runSearch()
                }}
                placeholder="Enter complaint ID, e.g. CIV-2520"
                className="civic-input pl-10 uppercase placeholder:normal-case"
                aria-label="Complaint ID"
              />
            </div>
            <Button
              variant="primary"
              size="md"
              loading={searching}
              onClick={() => void runSearch()}
              leadingIcon={!searching ? <Search className="h-4 w-4" /> : undefined}
            >
              Track
            </Button>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setQuery(DEMO_EXAMPLE_ID)
                setSelectedId(DEMO_EXAMPLE_ID)
                setSearched(true)
                setEditing(false)
              }}
              className="text-[12.5px] text-slate-400 transition hover:text-civic-cyan"
            >
              Try a demo report · {DEMO_EXAMPLE_ID}
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="text-[12.5px] font-medium text-civic-cyan hover:text-cyan-200"
              >
                Sign in to query PostgreSQL reports
              </button>
            )}
          </div>

          {myIssues.length > 0 && (
            <div className="mt-5">
              <div className="mb-2.5 font-mono text-[11px] uppercase tracking-[0.09em] text-slate-400">
                Your tracked reports
              </div>
              <div className="space-y-2">
                {myIssues.map((issue) => (
                  <button
                    key={issue.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(issue.id)
                      setQuery(issue.id)
                      setSearched(true)
                      setEditing(false)
                    }}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition',
                      selectedId === issue.id
                        ? 'border-civic-cyan/35 bg-civic-cyan/[0.08]'
                        : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.16]',
                    )}
                  >
                    <span className="font-mono text-[12px] font-medium text-civic-cyan">{issue.id}</span>
                    <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-slate-200">
                      {issue.title}
                    </span>
                    {issue.isBackend && (
                      <span className="rounded border border-civic-green/25 bg-civic-green/10 px-1.5 py-0.5 font-mono text-[11px] uppercase text-civic-green">
                        DB
                      </span>
                    )}
                    <StatusPill status={issue.status} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </SpotlightSurface>

      {searched && !selected && (
        <div className="panel flex min-h-52 flex-col items-center justify-center px-6 text-center">
          <FileSearch className="mb-3 h-7 w-7 text-slate-400" />
          <h3 className="heading-card">Complaint not found</h3>
          <p className="mt-2 max-w-sm text-[13px] leading-relaxed text-slate-400">
            Check the tracking ID and try again. IDs begin with CIV-.
          </p>
        </div>
      )}

      {selected && (
        <motion.div
          key={selected.id}
          initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          className="panel overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[13px] font-medium text-civic-cyan">{selected.id}</span>
              <StatusPill status={selected.status} />
              {selected.isBackend && (
                <span className="rounded-md border border-civic-green/25 bg-civic-green/10 px-2 py-0.5 font-mono text-[11px] uppercase text-civic-green">
                  PostgreSQL
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              {canCitizenEdit && !editing && (
                <button
                  type="button"
                  onClick={startEdit}
                  className="flex items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 py-1 text-[12px] font-medium text-slate-200 transition hover:border-civic-cyan/35 hover:text-civic-cyan"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
              )}
              <span className="text-[12px] text-slate-400">
                Updated {relativeTime(selected.updatedAt)}
              </span>
            </div>
          </div>
          <div className="p-5">
            {editing ? (
              <div className="space-y-3.5 rounded-xl border border-civic-cyan/25 bg-civic-cyan/[0.04] p-4">
                <div className="font-mono text-[11.5px] uppercase tracking-[0.09em] text-civic-cyan">
                  Edit open report
                </div>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="civic-input h-10 text-[14px]"
                  placeholder="Report title"
                />
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  className="civic-input text-[14px]"
                  placeholder="Report description"
                />
                <div className="flex justify-end gap-2.5">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={savingEdit}
                    onClick={() => void saveEdit()}
                  >
                    Save changes
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3">
                <CategoryIcon category={selected.category} size="md" />
                <div>
                  <h3 className="text-[18px] font-semibold leading-snug tracking-[-0.02em] text-white">
                    {selected.title}
                  </h3>
                  <div className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-slate-400">
                    <MapPin className="h-3.5 w-3.5 text-civic-cyan/80" />
                    {selected.location.address} · {selected.location.area}
                  </div>
                </div>
              </div>
            )}

            <div className="mt-5 flex items-center gap-0">
              {STATUS_ORDER.map((status, index) => {
                const meta = STATUS_META[status]
                const complete = meta.step <= STATUS_META[selected.status].step
                return (
                  <div key={status} className="flex flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center gap-2">
                      <span
                        className={cn(
                          'grid h-6 w-6 place-items-center rounded-full border text-[11px] font-mono',
                          complete
                            ? 'border-civic-cyan/45 bg-civic-cyan/[0.15] text-civic-cyan'
                            : 'border-white/[0.1] text-slate-500',
                        )}
                      >
                        {meta.step < STATUS_META[selected.status].step ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          meta.step
                        )}
                      </span>
                      <span
                        className={cn(
                          'whitespace-nowrap font-mono text-[11px] uppercase tracking-[0.04em]',
                          complete ? 'text-slate-200' : 'text-slate-500',
                        )}
                      >
                        {status}
                      </span>
                    </div>
                    {index < STATUS_ORDER.length - 1 && (
                      <span
                        className={cn(
                          'mb-5 h-px flex-1',
                          complete && meta.step < STATUS_META[selected.status].step
                            ? 'bg-civic-cyan/40'
                            : 'bg-white/[0.08]',
                        )}
                      />
                    )}
                  </div>
                )
              })}
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">Reported</div>
                <div className="mt-1 text-[13.5px] font-medium text-slate-200">{formatDate(selected.reportedAt)}</div>
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5">
                <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">AI severity</div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <SeverityPill severity={selected.severity} showDot={false} />
                </div>
              </div>
            </div>

            <div className="mt-3.5 rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5">
              <div className="flex items-center gap-2">
                <Clock3 className="h-3.5 w-3.5 text-slate-400" />
                <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-slate-400">
                  Latest activity
                </span>
              </div>
              <p className="mt-2 text-[13px] leading-relaxed text-slate-300">
                {selected.notes[selected.notes.length - 1]?.message ??
                  'Report queued for verification.'}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  )
}
