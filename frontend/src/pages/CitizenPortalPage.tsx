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
  ChevronDown,
  CircleHelp,
  Clock3,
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
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'
import { DemoTag, SeverityPill, StatusPill } from '@/components/ui/Badge'
import { CategoryIcon } from '@/components/ui/CategoryIcon'
import { Field } from '@/components/ui/Form'
import { AREAS, CATEGORY_META, CATEGORY_ORDER, CITY, STATUS_ORDER, STATUS_META } from '@/data/constants'
import type {
  AiClassification,
  CivicIssue,
  IssueCategory,
  ReportDraft,
} from '@/data/types'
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
  const { issues, city, addCitizenReport, myIssueIds, notify } = useCivicData()
  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = searchParams.get('tab') === 'track' ? 'track' : 'report'
  const [activeTab, setActiveTab] = useState<PortalTab>(initialTab)

  const switchTab = (tab: PortalTab) => {
    setActiveTab(tab)
    setSearchParams(tab === 'track' ? { tab: 'track' } : {}, { replace: true })
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-ink-950">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[650px]"
        style={{
          background:
            'radial-gradient(ellipse 55% 70% at 73% 0%, rgba(20,50,72,0.27), transparent 65%), radial-gradient(ellipse 30% 35% at 15% 15%, rgba(56,189,248,0.05), transparent 70%)',
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[550px] opacity-20 [mask-image:linear-gradient(to_bottom,black,transparent)]">
        <div className="dot-grid h-full w-full" />
      </div>

      <header className="relative z-20 border-b border-white/[0.06] bg-[#080b12]/65 backdrop-blur-xl">
        <div className="mx-auto flex h-[64px] max-w-[1220px] items-center justify-between px-5 lg:px-7">
          <Link to="/" aria-label="CivicOS home">
            <Logo />
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden items-center gap-1.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600 sm:flex">
              <MapPin className="h-3 w-3" />
              {city.name} · Citizen channel
            </span>
            <Link to="/dashboard">
              <Button variant="secondary" size="sm">
                City dashboard
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1220px] px-5 pb-20 pt-10 lg:px-7 lg:pt-14">
        <div className="mb-9 grid gap-10 lg:grid-cols-[0.82fr_1.18fr] lg:items-start lg:gap-14">
          <div className="lg:pt-3">
            <div className="eyebrow mb-3 flex items-center gap-2.5">
              <span className="text-civic-cyan/65">Citizen portal</span>
              <span className="h-px w-5 bg-civic-cyan/25" />
              Public infrastructure channel
            </div>
            <h1 className="text-[34px] font-medium leading-[1.08] tracking-[-0.05em] text-slate-100 sm:text-[42px]">
              Every report
              <br />
              makes the city
              <br />
              <span className="bg-gradient-to-r from-slate-100 to-civic-cyan bg-clip-text text-transparent">
                smarter.
              </span>
            </h1>
            <p className="mt-5 max-w-[420px] text-[12px] leading-[1.8] text-slate-500">
              Report a pothole, water leak, waste blackspot or failed streetlight. Your report becomes a
              structured signal that city teams can verify, connect and resolve.
            </p>

            <div className="mt-8 space-y-3">
              {[
                {
                  icon: Sparkles,
                  title: 'AI-assisted classification',
                  copy: 'Your description and photo are analysed to help route the report faster.',
                },
                {
                  icon: MapPin,
                  title: 'Precise location context',
                  copy: 'Share your current position or enter the nearest landmark and area.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Track it transparently',
                  copy: 'Follow every status change from verification to field resolution.',
                },
              ].map((item) => {
                const Icon = item.icon
                return (
                  <div key={item.title} className="flex gap-3">
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-white/[0.07] bg-white/[0.025] text-civic-cyan/75">
                      <Icon className="h-3.5 w-3.5" strokeWidth={1.6} />
                    </span>
                    <div>
                      <div className="text-[11px] font-medium text-slate-300">{item.title}</div>
                      <div className="mt-0.5 text-[10px] leading-relaxed text-slate-600">{item.copy}</div>
                    </div>
                  </div>
                )
              })}
            </div>

            <div className="mt-8 rounded-lg border border-white/[0.065] bg-white/[0.018] p-3.5">
              <div className="flex items-center gap-2">
                <CircleHelp className="h-3.5 w-3.5 text-slate-500" />
                <span className="text-[10px] font-medium text-slate-400">What happens next?</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {[
                  'Your complaint receives a unique tracking ID.',
                  'City AI checks category, severity and nearby signals.',
                  'An operator verifies and dispatches the right crew.',
                ].map((step, index) => (
                  <div key={step} className="flex items-center gap-2 text-[9.5px] text-slate-600">
                    <span className="grid h-4 w-4 shrink-0 place-items-center rounded-full border border-white/[0.07] font-mono text-[7px] text-slate-600">
                      {index + 1}
                    </span>
                    {step}
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-start gap-2 rounded-md border border-civic-amber/[0.11] bg-civic-amber/[0.025] px-3 py-2.5">
              <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-civic-amber/55" />
              <p className="text-[8.5px] leading-relaxed text-slate-600">
                This is a demo civic channel. It does not replace emergency services. For immediate
                danger, contact local emergency responders.
              </p>
            </div>
          </div>

          <div className="min-w-0">
            <div className="mb-4 inline-flex items-center gap-0.5 rounded-lg border border-white/[0.07] bg-white/[0.02] p-0.5">
              <button
                onClick={() => switchTab('report')}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-md px-3.5 text-[10.5px] font-medium transition',
                  activeTab === 'report'
                    ? 'bg-white/[0.08] text-slate-100'
                    : 'text-slate-500 hover:text-slate-300',
                )}
              >
                <Camera className="h-3 w-3" /> Report an issue
              </button>
              <button
                onClick={() => switchTab('track')}
                className={cn(
                  'flex h-8 items-center gap-1.5 rounded-md px-3.5 text-[10.5px] font-medium transition',
                  activeTab === 'track'
                    ? 'bg-white/[0.08] text-slate-100'
                    : 'text-slate-500 hover:text-slate-300',
                )}
              >
                <FileSearch className="h-3 w-3" /> Track my reports
                {myIssueIds.length > 0 && (
                  <span className="ml-0.5 rounded bg-civic-cyan/10 px-1 py-0.5 font-mono text-[7.5px] text-civic-cyan">
                    {myIssueIds.length}
                  </span>
                )}
              </button>
            </div>

            {activeTab === 'report' ? (
              <ReportForm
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
                issues={issues}
                addCitizenReport={addCitizenReport}
              />
            ) : (
              <TrackPanel
                issues={issues}
                myIssueIds={myIssueIds}
                initialTrackId={searchParams.get('track') ?? ''}
              />
            )}
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-white/[0.055] bg-[#070a10]/75">
        <div className="mx-auto flex max-w-[1220px] flex-wrap items-center justify-between gap-4 px-5 py-5 lg:px-7">
          <div className="flex items-center gap-3 font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-700">
            <span>© 2026 CivicOS</span>
            <span className="h-2 w-px bg-white/10" />
            <span>Public infrastructure demo</span>
          </div>
          <Link
            to="/"
            className="flex items-center gap-1.5 text-[9px] text-slate-600 transition hover:text-slate-300"
          >
            <ArrowLeft className="h-3 w-3" /> Back to platform
          </Link>
        </div>
      </footer>
    </div>
  )
}

function ReportForm({
  addCitizenReport,
  onSubmitted,
  onTrack,
}: {
  addCitizenReport: (draft: ReportDraft, classification: AiClassification) => CivicIssue
  onSubmitted: (issue: CivicIssue) => void
  onTrack: (issueId: string) => void
  issues: CivicIssue[]
}) {
  const { notify } = useCivicData()
  const [category, setCategory] = useState<IssueCategory | null>(null)
  const [description, setDescription] = useState('')
  const [area, setArea] = useState<(typeof AREAS)[number]['name']>('Koramangala')
  const [address, setAddress] = useState('')
  const [reporterName, setReporterName] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [file, setFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isLocating, setIsLocating] = useState(false)
  const [isListening, setIsListening] = useState(false)
  const [analysisState, setAnalysisState] = useState<'idle' | 'analyzing' | 'complete'>('idle')
  const [analysisStep, setAnalysisStep] = useState(0)
  const [classification, setClassification] = useState<AiClassification | null>(null)
  const [submittedIssue, setSubmittedIssue] = useState<CivicIssue | null>(null)
  const [error, setError] = useState('')
  const fileInputRef = useRef<HTMLInputElement>(null)
  const recognitionRef = useRef<{ stop: () => void } | null>(null)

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
      notify({ title: 'Unsupported file', description: 'Upload a JPG, PNG or WebP image.', tone: 'warning' })
      return
    }
    if (selected.size > 6 * 1024 * 1024) {
      notify({ title: 'Image too large', description: 'Choose an image smaller than 6 MB.', tone: 'warning' })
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
      notify({ title: 'Location unavailable', description: 'This browser does not support geolocation.', tone: 'warning' })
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
      notify({ title: 'Voice capture stopped', description: 'Check microphone permissions and retry.', tone: 'warning' })
    }
    recognitionRef.current = recognition
    recognition.start()
    setIsListening(true)
    notify({ title: 'Listening', description: 'Describe the issue. Tap the microphone again to stop.', tone: 'info' })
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
      setError('The analysis service did not respond. Your report can still be submitted for manual review.')
    }
  }

  const submit = () => {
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
    const issue = addCitizenReport(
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
  }

  const resetForm = () => {
    setCategory(null)
    setDescription('')
    setAddress('')
    setReporterName('')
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
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="panel overflow-hidden"
      >
        <div className="border-b border-white/[0.06] bg-gradient-to-b from-civic-green/[0.07] to-transparent px-6 py-8 text-center">
          <div className="relative mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full border border-civic-green/25 bg-civic-green/[0.08]">
            <CheckCircle2 className="h-6 w-6 text-civic-green" />
            <span className="absolute inset-0 animate-ping rounded-full border border-civic-green/15" />
          </div>
          <div className="font-mono text-[8px] uppercase tracking-[0.16em] text-civic-green/70">
            Report received
          </div>
          <h2 className="mt-2 text-[22px] font-medium tracking-[-0.04em] text-slate-100">
            Your signal is in the queue.
          </h2>
          <p className="mx-auto mt-2 max-w-[420px] text-[10.5px] leading-relaxed text-slate-500">
            CivicOS has created a structured complaint and provisionally assessed it using the
            deterministic demo classifier.
          </p>
        </div>
        <div className="p-5">
          <div className="flex items-center justify-between rounded-lg border border-civic-cyan/15 bg-civic-cyan/[0.035] px-4 py-3">
            <div>
              <div className="font-mono text-[7.5px] uppercase tracking-[0.13em] text-slate-600">
                Tracking ID
              </div>
              <div className="mt-1 font-mono text-[18px] font-medium tracking-[-0.02em] text-civic-cyan">
                {submittedIssue.id}
              </div>
            </div>
            <StatusPill status={submittedIssue.status} />
          </div>

          <div className="mt-4 rounded-lg border border-white/[0.07] bg-white/[0.018] p-4">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[10px] font-medium text-slate-300">
                <Sparkles className="h-3 w-3 text-civic-cyan" /> AI-assisted assessment
              </span>
              <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.04] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-amber/70">
                Demo inference
              </span>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <SeverityPill severity={submittedIssue.severity} />
              <span className="text-[10px] text-slate-500">
                {CATEGORY_META[submittedIssue.category].label} ·{' '}
                {submittedIssue.ai.confidence}% confidence
              </span>
            </div>
            <p className="mt-2.5 text-[10px] leading-relaxed text-slate-500">
              {submittedIssue.ai.analysis}
            </p>
          </div>

          <div className="mt-4">
            <div className="label mb-3">What happens next</div>
            <div className="space-y-2.5">
              {[
                ['Report logged', 'Your complaint is now in the city register.'],
                ['AI verification', 'Severity and duplicate proximity are checked.'],
                ['Operator dispatch', 'A maintenance team is assigned and scheduled.'],
              ].map(([title, copy], index) => (
                <div key={title} className="flex items-start gap-2.5">
                  <span
                    className={cn(
                      'mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border font-mono text-[7px]',
                      index === 0
                        ? 'border-civic-green/30 bg-civic-green/[0.08] text-civic-green'
                        : 'border-white/[0.08] text-slate-700',
                    )}
                  >
                    {index === 0 ? <Check className="h-2 w-2" /> : index + 1}
                  </span>
                  <div>
                    <div className="text-[9.5px] font-medium text-slate-400">{title}</div>
                    <div className="mt-0.5 text-[8.5px] text-slate-600">{copy}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row">
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => onTrack(submittedIssue.id)}
              trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Track this report
            </Button>
            <Button variant="secondary" className="flex-1" onClick={resetForm}>
              Submit another report
            </Button>
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <div className="panel overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded border border-civic-cyan/15 bg-civic-cyan/[0.05]">
            <Send className="h-3 w-3 text-civic-cyan" />
          </span>
          <span className="text-[11px] font-medium text-slate-200">New civic report</span>
        </div>
        <div className="flex items-center gap-2.5">
          <DemoTag />
          <span className="hidden font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700 sm:inline">
            ~2 min
          </span>
        </div>
      </div>

      <div className="border-b border-white/[0.055] px-4 py-3 sm:px-5">
        <div className="flex items-center gap-0">
          {PROGRESS_STEPS.map((step, index) => (
            <div key={step.number} className="flex flex-1 items-center last:flex-none">
              <div className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'grid h-[18px] w-[18px] place-items-center rounded-full border font-mono text-[7px]',
                    index + 1 <= currentStep
                      ? 'border-civic-cyan/30 bg-civic-cyan/[0.08] text-civic-cyan'
                      : 'border-white/[0.07] text-slate-700',
                  )}
                >
                  {index + 1 < currentStep ? <Check className="h-2.5 w-2.5" /> : step.number}
                </span>
                <span
                  className={cn(
                    'text-[8.5px]',
                    index + 1 <= currentStep ? 'text-slate-400' : 'text-slate-700',
                  )}
                >
                  {step.label}
                </span>
              </div>
              {index < PROGRESS_STEPS.length - 1 && (
                <span
                  className={cn(
                    'mx-2.5 h-px flex-1',
                    index + 1 < currentStep ? 'bg-civic-cyan/25' : 'bg-white/[0.06]',
                  )}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-5 p-4 sm:p-5">
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-slate-500">
              What are you reporting? <span className="text-civic-cyan/60">*</span>
            </span>
            <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
              Select one
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {CATEGORY_ORDER.map((item) => {
              const meta = CATEGORY_META[item]
              const selected = category === item
              return (
                <button
                  key={item}
                  type="button"
                  onClick={() => updateCategory(item)}
                  className={cn(
                    'focus-ring group rounded-lg border p-2.5 text-left transition-all duration-150',
                    selected
                      ? 'border-civic-cyan/35 bg-civic-cyan/[0.055]'
                      : 'border-white/[0.07] bg-white/[0.015] hover:border-white/[0.13] hover:bg-white/[0.03]',
                  )}
                  aria-pressed={selected}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="grid h-6 w-6 place-items-center rounded border"
                      style={{
                        color: meta.color,
                        borderColor: selected ? `${meta.color}40` : 'rgba(148,163,184,0.1)',
                        backgroundColor: selected ? `${meta.color}12` : 'rgba(255,255,255,0.02)',
                      }}
                    >
                      <CategoryIcon
                        category={item}
                        size="xs"
                        className="h-6 w-6 border-0 bg-transparent"
                      />
                    </span>
                    {selected && <Check className="h-3 w-3 text-civic-cyan" />}
                  </div>
                  <div className="mt-1.5 text-[9.5px] font-medium leading-tight text-slate-300">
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
              className="civic-input resize-none pr-11 leading-relaxed"
            />
            <button
              type="button"
              onClick={startVoice}
              className={cn(
                'absolute bottom-2.5 right-2.5 grid h-7 w-7 place-items-center rounded-md border transition',
                isListening
                  ? 'border-civic-rose/35 bg-civic-rose/[0.11] text-civic-rose'
                  : 'border-white/[0.08] bg-white/[0.025] text-slate-500 hover:text-slate-200',
              )}
              aria-label={isListening ? 'Stop voice input' : 'Describe issue by voice'}
              title="Voice input"
            >
              {isListening ? (
                <span className="relative flex h-3 w-3 items-center justify-center">
                  <MicOff className="relative z-10 h-3 w-3" />
                  <span className="absolute inset-0 animate-ping rounded-full bg-civic-rose/20" />
                </span>
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </Field>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[10.5px] font-medium uppercase tracking-[0.12em] text-slate-500">
              Photo evidence
            </span>
            <span className="text-[9px] text-slate-600">Optional · JPG, PNG, WebP</span>
          </div>
          {imagePreview ? (
            <div className="relative overflow-hidden rounded-lg border border-white/[0.08]">
              <img
                src={imagePreview}
                alt="Selected report evidence"
                className="h-[150px] w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
              <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1.5 rounded border border-white/10 bg-black/45 px-2 py-1 backdrop-blur">
                <BadgeCheck className="h-3 w-3 text-civic-green" />
                <span className="max-w-[210px] truncate text-[8.5px] text-slate-300">
                  {file?.name}
                </span>
              </div>
              <button
                onClick={() => {
                  setFile(null)
                  setImagePreview(null)
                  clearAnalysis()
                }}
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md border border-white/10 bg-black/50 text-slate-300 backdrop-blur transition hover:bg-black/70 hover:text-white"
                aria-label="Remove selected photo"
              >
                <X className="h-3.5 w-3.5" />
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
                'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-6 transition',
                isDragging
                  ? 'border-civic-cyan/40 bg-civic-cyan/[0.05]'
                  : 'border-white/[0.11] bg-white/[0.012] hover:border-white/[0.18]',
              )}
              onClick={() => fileInputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') fileInputRef.current?.click()
              }}
            >
              <span className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.025] text-slate-500">
                <ImagePlus className="h-4 w-4" />
              </span>
              <span className="mt-2 text-[10px] font-medium text-slate-400">
                Drag a photo here, or <span className="text-civic-cyan">browse</span>
              </span>
              <span className="mt-1 text-[8.5px] text-slate-600">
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

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Area / ward" htmlFor="area">
            <div className="relative">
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
              <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 hidden h-3 w-3 -translate-y-1/2 text-slate-600" />
            </div>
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

        <div className="rounded-lg border border-white/[0.07] bg-white/[0.015] p-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-md border border-white/[0.07] bg-white/[0.02] text-slate-500">
                <MapPin className="h-3.5 w-3.5" />
              </span>
              <div>
                <div className="text-[10px] font-medium text-slate-400">Location capture</div>
                <div className="mt-0.5 font-mono text-[7.5px] text-slate-600">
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
              leadingIcon={!isLocating ? <MapPin className="h-3 w-3" /> : undefined}
            >
              {coords ? 'Refresh' : 'Use my location'}
            </Button>
          </div>
          {coords && (
            <div className="mt-2.5 flex items-center gap-1.5 rounded border border-civic-green/15 bg-civic-green/[0.04] px-2 py-1.5">
              <CheckCircle2 className="h-3 w-3 text-civic-green" />
              <span className="text-[8.5px] text-civic-green/80">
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
          <div className="flex items-start gap-2 rounded-md border border-civic-rose/20 bg-civic-rose/[0.05] px-3 py-2.5">
            <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-civic-rose" />
            <p className="text-[9.5px] leading-relaxed text-civic-rose/85">{error}</p>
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
              <div className="rounded-lg border border-civic-cyan/15 bg-civic-cyan/[0.025] p-3.5">
                <div className="flex items-center gap-2">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-civic-cyan" />
                  <span className="text-[10px] font-medium text-slate-300">
                    Analyzing civic signal…
                  </span>
                  <span className="ml-auto font-mono text-[7px] uppercase tracking-[0.1em] text-slate-600">
                    Demo inference
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {['Reading report context', 'Checking category signals', 'Weighting severity and safety'].map(
                    (label, index) => (
                      <div key={label} className="flex items-center gap-2">
                        <span
                          className={cn(
                            'grid h-3.5 w-3.5 place-items-center rounded-full border',
                            analysisStep > index
                              ? 'border-civic-green/25 bg-civic-green/[0.08] text-civic-green'
                              : analysisStep === index
                                ? 'border-civic-cyan/25 bg-civic-cyan/[0.08] text-civic-cyan'
                                : 'border-white/[0.06] text-slate-700',
                          )}
                        >
                          {analysisStep > index ? (
                            <Check className="h-2 w-2" />
                          ) : (
                            <span className="h-1 w-1 rounded-full bg-current" />
                          )}
                        </span>
                        <span
                          className={cn(
                            'text-[8.5px]',
                            analysisStep >= index ? 'text-slate-500' : 'text-slate-700',
                          )}
                        >
                          {label}
                        </span>
                      </div>
                    ),
                  )}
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
              <div className="rounded-lg border border-civic-cyan/18 bg-civic-cyan/[0.03] p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[10px] font-medium text-civic-cyan">
                    <Sparkles className="h-3 w-3" /> Signal classified
                  </span>
                  <span className="rounded border border-civic-amber/15 bg-civic-amber/[0.045] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-amber/70">
                    {classification.source === 'gemini' ? 'Gemini analysis' : 'Demo classifier'}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <SeverityPill severity={classification.severity} />
                  <span className="flex items-center gap-1.5 rounded border border-white/[0.07] bg-white/[0.025] px-1.5 py-0.5 text-[8.5px] text-slate-400">
                    <CategoryIcon category={classification.category} size="xs" className="h-4 w-4 border-0 bg-transparent" />
                    {CATEGORY_META[classification.category].label}
                  </span>
                  <span className="ml-auto font-mono text-[8px] text-slate-500">
                    {classification.confidence}% confidence
                  </span>
                </div>
                <p className="mt-2.5 text-[9.5px] leading-relaxed text-slate-400">
                  {classification.summary}
                </p>
                {classification.category !== category && (
                  <div className="mt-2 rounded border border-civic-indigo/15 bg-civic-indigo/[0.04] px-2 py-1.5 text-[8px] text-civic-indigo/80">
                    Description signals suggest &ldquo;{CATEGORY_META[classification.category].label}
                    &rdquo; fits better than your initial category. The suggested category will be used.
                  </div>
                )}
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {classification.signals.slice(0, 3).map((signal) => (
                    <span
                      key={signal}
                      className="rounded border border-white/[0.06] bg-white/[0.02] px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.07em] text-slate-600"
                    >
                      {signal}
                    </span>
                  ))}
                </div>
                <p className="mt-2 text-[7.5px] leading-relaxed text-slate-700">
                  Simulated inference for demonstration. A city operator must verify this assessment.
                  {classification.source === 'demo-rules' && ' No external AI credential is connected.'}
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
            leadingIcon={<Send className="h-4 w-4" />}
            onClick={submit}
          >
            Submit report · {CATEGORY_META[classification.category].label}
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
            {analysisState === 'analyzing' ? 'Analyzing signal…' : 'Analyze with CivicOS'}
          </Button>
        )}
        <div className="flex items-center justify-center gap-1.5 -mt-2">
          <Upload className="h-2.5 w-2.5 text-slate-700" />
          <span className="font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-700">
            Demo environment · local processing fallback
          </span>
        </div>
      </div>
    </div>
  )
}

function TrackPanel({
  issues,
  myIssueIds,
  initialTrackId,
}: {
  issues: CivicIssue[]
  myIssueIds: string[]
  initialTrackId: string
}) {
  const [query, setQuery] = useState(initialTrackId)
  const [selectedId, setSelectedId] = useState(initialTrackId)
  const [searched, setSearched] = useState(Boolean(initialTrackId))

  const myIssues = myIssueIds
    .map((id) => issues.find((issue) => issue.id === id))
    .filter((issue): issue is CivicIssue => Boolean(issue))
  const selected = selectedId ? issues.find((issue) => issue.id === selectedId) : undefined

  useEffect(() => {
    if (initialTrackId) {
      setQuery(initialTrackId)
      setSelectedId(initialTrackId)
      setSearched(true)
    }
  }, [initialTrackId])

  const runSearch = () => {
    const normalized = query.trim().toUpperCase()
    if (!normalized) return
    setSelectedId(normalized)
    setSearched(true)
  }

  return (
    <div className="space-y-4">
      <div className="panel overflow-hidden">
        <div className="panel-header">
          <div>
            <div className="eyebrow mb-1.5">Complaint register</div>
            <h2 className="text-[12.5px] font-medium text-slate-200">Track your reports</h2>
          </div>
          <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
            {myIssues.length} submitted
          </span>
        </div>
        <div className="p-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-600" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') runSearch()
                }}
                placeholder="Enter complaint ID, e.g. CIV-2520"
                className="civic-input pl-9 uppercase placeholder:normal-case"
                aria-label="Complaint ID"
              />
            </div>
            <Button variant="primary" onClick={runSearch} leadingIcon={<Search className="h-3.5 w-3.5" />}>
              Track
            </Button>
          </div>
          <button
            onClick={() => {
              setQuery(DEMO_EXAMPLE_ID)
              setSelectedId(DEMO_EXAMPLE_ID)
              setSearched(true)
            }}
            className="mt-2 text-[8.5px] text-slate-600 transition hover:text-civic-cyan"
          >
            Try a demo report · {DEMO_EXAMPLE_ID}
          </button>

          {myIssues.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                Reports submitted on this device
              </div>
              <div className="space-y-1.5">
                {myIssues.map((issue) => (
                  <button
                    key={issue.id}
                    onClick={() => {
                      setSelectedId(issue.id)
                      setQuery(issue.id)
                      setSearched(true)
                    }}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition',
                      selectedId === issue.id
                        ? 'border-civic-cyan/20 bg-civic-cyan/[0.04]'
                        : 'border-white/[0.06] bg-white/[0.012] hover:border-white/[0.1]',
                    )}
                  >
                    <span className="font-mono text-[8px] text-civic-cyan/70">{issue.id}</span>
                    <span className="min-w-0 flex-1 truncate text-[9.5px] text-slate-400">
                      {issue.title}
                    </span>
                    <StatusPill status={issue.status} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {searched && !selected && (
        <div className="panel flex min-h-48 flex-col items-center justify-center px-6 text-center">
          <FileSearch className="mb-3 h-6 w-6 text-slate-600" />
          <h3 className="text-[12px] font-medium text-slate-300">Complaint not found</h3>
          <p className="mt-1.5 max-w-xs text-[10px] leading-relaxed text-slate-500">
            Check the tracking ID and try again. Demo IDs begin with CIV-.
          </p>
        </div>
      )}

      {selected && (
        <motion.div
          key={selected.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="panel overflow-hidden"
        >
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-[9px] text-civic-cyan/80">{selected.id}</span>
              <StatusPill status={selected.status} />
            </div>
            <span className="text-[8.5px] text-slate-600">
              Updated {relativeTime(selected.updatedAt)}
            </span>
          </div>
          <div className="p-4">
            <div className="flex items-start gap-2.5">
              <CategoryIcon category={selected.category} />
              <div>
                <h3 className="text-[14px] font-medium leading-snug tracking-[-0.02em] text-slate-100">
                  {selected.title}
                </h3>
                <div className="mt-1 flex items-center gap-1.5 text-[9px] text-slate-500">
                  <MapPin className="h-2.5 w-2.5" />
                  {selected.location.address} · {selected.location.area}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-0">
              {STATUS_ORDER.map((status, index) => {
                const meta = STATUS_META[status]
                const complete = meta.step <= STATUS_META[selected.status].step
                return (
                  <div key={status} className="flex flex-1 items-center last:flex-none">
                    <div className="flex flex-col items-center gap-1.5">
                      <span
                        className={cn(
                          'grid h-5 w-5 place-items-center rounded-full border text-[8px]',
                          complete
                            ? 'border-civic-cyan/30 bg-civic-cyan/[0.08] text-civic-cyan'
                            : 'border-white/[0.07] text-slate-700',
                        )}
                      >
                        {meta.step < STATUS_META[selected.status].step ? (
                          <Check className="h-2.5 w-2.5" />
                        ) : (
                          meta.step
                        )}
                      </span>
                      <span
                        className={cn(
                          'whitespace-nowrap font-mono text-[6px] uppercase tracking-[0.04em]',
                          complete ? 'text-slate-400' : 'text-slate-700',
                        )}
                      >
                        {status}
                      </span>
                    </div>
                    {index < STATUS_ORDER.length - 1 && (
                      <span
                        className={cn(
                          'mb-4 h-px flex-1',
                          complete && meta.step < STATUS_META[selected.status].step
                            ? 'bg-civic-cyan/25'
                            : 'bg-white/[0.06]',
                        )}
                      />
                    )}
                  </div>
                )
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded border border-white/[0.06] bg-white/[0.018] px-2.5 py-2">
                <div className="label text-[7px]">Reported</div>
                <div className="mt-1 text-[9.5px] text-slate-400">{formatDate(selected.reportedAt)}</div>
              </div>
              <div className="rounded border border-white/[0.06] bg-white/[0.018] px-2.5 py-2">
                <div className="label text-[7px]">AI severity</div>
                <div className="mt-1 flex items-center gap-1.5">
                  <SeverityPill severity={selected.severity} showDot={false} />
                </div>
              </div>
            </div>

            <div className="mt-3 rounded-md border border-white/[0.06] bg-white/[0.012] p-3">
              <div className="flex items-center gap-1.5">
                <Clock3 className="h-3 w-3 text-slate-600" />
                <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-slate-600">
                  Latest activity
                </span>
              </div>
              <p className="mt-1.5 text-[9.5px] leading-relaxed text-slate-500">
                {selected.notes[selected.notes.length - 1]?.message ?? 'Report queued for verification.'}
              </p>
            </div>
            <p className="mt-2.5 text-[7.5px] leading-relaxed text-slate-700">
              Demo status data for illustration. Production tracking connects to the Neon PostgreSQL
              report register.
            </p>
          </div>
        </motion.div>
      )}
    </div>
  )
}
