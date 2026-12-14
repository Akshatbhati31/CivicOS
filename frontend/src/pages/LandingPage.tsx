import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  ArrowUpRight,
  BrainCircuit,
  Camera,
  Check,
  ChevronRight,
  CircleCheck,
  GitMerge,
  MapPin,
  Menu,
  Radar,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  Waypoints,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { CitySignalVisual } from '@/components/landing/CitySignalVisual'
import { Button } from '@/components/ui/Button'
import { DemoTag, LiveTag } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'

const STATS = [
  { label: 'Infrastructure issues monitored', value: '1,284', meta: 'across 12 demo areas' },
  { label: 'Active reports', value: '342', meta: '30-day signal window' },
  { label: 'High-priority issues', value: '27', meta: 'weighted impact queue' },
  { label: 'Estimated resources optimized', value: '₹8.4Cr', meta: 'simulated work orders' },
]

const STEPS = [
  {
    number: '01',
    title: 'Citizens report',
    copy: 'A photo, location and short description become a structured civic signal — not an unstructured inbox item.',
    icon: Camera,
  },
  {
    number: '02',
    title: 'AI analyzes',
    copy: 'Vision and language analysis classify the issue, estimate severity and surface the likely infrastructure failure.',
    icon: ScanSearch,
  },
  {
    number: '03',
    title: 'Intelligence connects',
    copy: 'Spatial clustering links repeat reports inside the same road segment, drain catchment or lighting circuit.',
    icon: GitMerge,
  },
  {
    number: '04',
    title: 'Optimizer allocates',
    copy: 'A constraint solver translates budget and crew capacity into a defensible, ranked intervention plan.',
    icon: SlidersHorizontal,
  },
  {
    number: '05',
    title: 'City resolves',
    copy: 'Every assignment, status change and close-out is tracked against SLA and linked back to the originating signal.',
    icon: CircleCheck,
  },
]

const FEATURES = [
  {
    icon: ScanSearch,
    title: 'AI-powered image analysis',
    copy: 'Computer vision reads field imagery to classify the defect, estimate severity and flag safety exposure.',
    tag: 'VISION LAYER',
  },
  {
    icon: GitMerge,
    title: 'Duplicate issue detection',
    copy: 'Nearby reports are matched by category, distance and visual similarity so crews inspect one cause, not ten symptoms.',
    tag: 'SIGNAL FUSION',
  },
  {
    icon: MapPin,
    title: 'Geospatial intelligence',
    copy: 'Every signal is anchored to a live city map with zone, ward and impact-radius context.',
    tag: 'GEO SPATIAL',
  },
  {
    icon: Radar,
    title: 'Infrastructure hotspots',
    copy: 'Recurrence scoring reveals streets and catchments where infrastructure keeps failing in the same place.',
    tag: 'PATTERN DETECTION',
  },
  {
    icon: SlidersHorizontal,
    title: 'Resource allocation',
    copy: 'Budget, crew hours and priority weights are solved together to produce the highest-impact feasible plan.',
    tag: 'CONSTRAINT SOLVER',
  },
  {
    icon: TrendingUp,
    title: 'Predictive maintenance',
    copy: 'Escalating clusters and repair histories help administrators move from reactive fixes to planned inspections.',
    tag: 'FORWARD SIGNAL',
  },
]

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ duration: 0.55, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

function SectionHeading({
  index,
  eyebrow,
  title,
  copy,
}: {
  index: string
  eyebrow: string
  title: ReactNode
  copy?: string
}) {
  return (
    <Reveal className="mb-10 flex flex-wrap items-end justify-between gap-6">
      <div>
        <div className="eyebrow mb-3 flex items-center gap-2.5">
          <span className="text-civic-cyan/65">{index}</span>
          <span className="h-px w-5 bg-civic-cyan/25" />
          {eyebrow}
        </div>
        <h2 className="max-w-[680px] text-[32px] font-medium leading-[1.14] tracking-[-0.045em] text-slate-100 sm:text-[38px]">
          {title}
        </h2>
      </div>
      {copy && (
        <p className="max-w-[340px] pb-1 text-[12px] leading-[1.75] text-slate-500">{copy}</p>
      )}
    </Reveal>
  )
}

function FeatureVisual({ index }: { index: number }) {
  if (index === 0) {
    return (
      <div className="relative h-[112px] overflow-hidden rounded-md border border-white/[0.06] bg-ink-950">
        <img
          src="/captures/road-1.svg"
          alt=""
          className="h-full w-full object-cover opacity-75"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#060b11]/60 to-transparent" />
        <div className="absolute left-[27%] top-[25%] h-[42%] w-[39%] border border-civic-rose/70">
          <span className="absolute -top-4 left-0 whitespace-nowrap font-mono text-[6px] uppercase tracking-[0.1em] text-civic-rose/90">
            Surface anomaly · 91%
          </span>
          <span className="absolute -left-px -top-px h-1.5 w-1.5 border-l border-t border-civic-rose" />
          <span className="absolute -right-px -top-px h-1.5 w-1.5 border-r border-t border-civic-rose" />
          <span className="absolute -bottom-px -left-px h-1.5 w-1.5 border-b border-l border-civic-rose" />
          <span className="absolute -bottom-px -right-px h-1.5 w-1.5 border-b border-r border-civic-rose" />
        </div>
        <div className="absolute bottom-2 left-2 rounded border border-white/10 bg-black/45 px-1.5 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-300 backdrop-blur">
          Vision pass
        </div>
      </div>
    )
  }
  if (index === 1) {
    return (
      <div className="relative flex h-[112px] flex-col justify-center rounded-md border border-white/[0.06] bg-ink-950 px-3">
        <div className="absolute left-1/2 top-1/2 h-px w-12 -translate-x-1/2 -translate-y-1/2 bg-gradient-to-r from-civic-cyan/20 to-civic-cyan/50" />
        <div className="relative flex items-center gap-2">
          <div className="flex-1 rounded border border-white/[0.08] bg-white/[0.025] p-1.5">
            <div className="font-mono text-[6px] text-slate-600">CIV-2481</div>
            <div className="mt-1 h-1 w-16 rounded bg-slate-600/50" />
            <div className="mt-1 h-1 w-10 rounded bg-slate-700/60" />
          </div>
          <div className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-civic-cyan/30 bg-civic-cyan/[0.1]">
            <GitMerge className="h-2.5 w-2.5 text-civic-cyan" />
          </div>
          <div className="flex-1 rounded border border-civic-cyan/20 bg-civic-cyan/[0.035] p-1.5">
            <div className="font-mono text-[6px] text-civic-cyan/70">CIV-2497</div>
            <div className="mt-1 h-1 w-14 rounded bg-slate-600/50" />
            <div className="mt-1 h-1 w-9 rounded bg-slate-700/60" />
          </div>
        </div>
        <div className="mt-2 text-center font-mono text-[6.5px] uppercase tracking-[0.14em] text-slate-600">
          94% spatial match · one cause
        </div>
      </div>
    )
  }
  if (index === 2) {
    return (
      <div className="data-grid relative h-[112px] overflow-hidden rounded-md border border-white/[0.06] bg-[#081018]">
        <svg viewBox="0 0 240 112" className="h-full w-full" aria-hidden="true">
          <path d="M-10 85 80 35l65 28 105-52" fill="none" stroke="#38BDF8" strokeOpacity=".16" />
          <path d="M15 0 55 112M110 0 94 112M180 0 201 112" stroke="#38BDF8" strokeOpacity=".08" />
          <path d="M0 58h240" stroke="#38BDF8" strokeOpacity=".06" />
          <g>
            <circle cx="64" cy="51" r="13" fill="#FB7185" fillOpacity=".07" stroke="#FB7185" strokeOpacity=".35" strokeDasharray="2 3" />
            <circle cx="64" cy="51" r="3" fill="#FB7185" />
            <circle cx="146" cy="75" r="8" fill="#FBBF24" fillOpacity=".06" stroke="#FBBF24" strokeOpacity=".3" strokeDasharray="2 3" />
            <circle cx="146" cy="75" r="2.5" fill="#FBBF24" />
            <circle cx="190" cy="37" r="9" fill="#38BDF8" fillOpacity=".06" stroke="#38BDF8" strokeOpacity=".3" strokeDasharray="2 3" />
            <circle cx="190" cy="37" r="2.5" fill="#38BDF8" />
          </g>
        </svg>
        <div className="absolute bottom-2 left-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-600">
          12.9352° N · 77.6245° E
        </div>
      </div>
    )
  }
  if (index === 3) {
    return (
      <div className="relative h-[112px] overflow-hidden rounded-md border border-white/[0.06] bg-ink-950">
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {[92, 68, 44].map((size, ringIndex) => (
            <span
              key={size}
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border"
              style={{
                width: size,
                height: size,
                borderColor: `rgba(251,113,133,${0.1 + ringIndex * 0.08})`,
              }}
            />
          ))}
          <span className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-civic-rose shadow-[0_0_14px_rgba(251,113,133,0.6)]" />
        </div>
        <span className="absolute right-[18%] top-[20%] h-1.5 w-1.5 rounded-full bg-civic-rose/50" />
        <span className="absolute bottom-[22%] left-[22%] h-1 w-1 rounded-full bg-civic-amber/70" />
        <span className="absolute bottom-2 left-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-civic-rose/50">
          Hotspot score · 0.91
        </span>
        <span className="absolute bottom-2 right-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-700">
          7 linked
        </span>
      </div>
    )
  }
  if (index === 4) {
    return (
      <div className="h-[112px] rounded-md border border-white/[0.06] bg-ink-950 p-3">
        <div className="flex items-center justify-between font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
          <span>Current allocation</span>
          <span>Impact 61</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
          <div className="h-full w-[61%] rounded-full bg-slate-600" />
        </div>
        <div className="mt-3 flex items-center justify-between font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-cyan/70">
          <span>AI-optimized</span>
          <span>Impact 88</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
          <div className="h-full w-[88%] rounded-full bg-civic-cyan shadow-[0_0_12px_rgba(56,189,248,0.4)]" />
        </div>
        <div className="mt-2 text-right font-mono text-[6px] uppercase tracking-[0.12em] text-slate-700">
          +44% public impact
        </div>
      </div>
    )
  }
  return (
    <div className="relative h-[112px] overflow-hidden rounded-md border border-white/[0.06] bg-ink-950">
      <svg viewBox="0 0 240 112" className="h-full w-full" aria-hidden="true">
        <g stroke="#94A3B8" strokeOpacity=".07">
          <path d="M0 28h240M0 56h240M0 84h240" />
          <path d="M48 0v112M96 0v112M144 0v112M192 0v112" />
        </g>
        <path d="M0 82C28 78 42 60 64 64s32 16 52 3 33-35 55-33 29 7 69-20" fill="none" stroke="#34D399" strokeWidth="1.5" />
        <path d="M140 67c24 4 36-10 54-14s34 4 46-13" fill="none" stroke="#38BDF8" strokeWidth="1" strokeDasharray="3 4" />
        <circle cx="140" cy="67" r="3" fill="#34D399" />
        <line x1="140" y1="20" x2="140" y2="94" stroke="#34D399" strokeOpacity=".15" strokeDasharray="2 4" />
        <circle cx="193" cy="40" r="2.5" fill="#38BDF8" />
      </svg>
      <div className="absolute left-2 top-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-600">
        Verified
      </div>
      <div className="absolute right-2 top-2 font-mono text-[6.5px] uppercase tracking-[0.12em] text-civic-cyan/60">
        Predicted risk
      </div>
    </div>
  )
}

export function LandingPage() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [signInOpen, setSignInOpen] = useState(false)
  const navigate = useNavigate()

  const enterDemo = (destination: string) => {
    setSignInOpen(false)
    navigate(destination)
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-ink-950">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[980px]"
        style={{
          background:
            'radial-gradient(ellipse 58% 55% at 74% 30%, rgba(24,58,82,0.26), transparent 70%), radial-gradient(ellipse 40% 35% at 18% 15%, rgba(56,189,248,0.05), transparent 65%), linear-gradient(180deg, #080b12 0%, #080b12 78%, transparent 100%)',
        }}
      />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-[760px] opacity-[0.26] [mask-image:linear-gradient(to_bottom,black,transparent)]">
        <div className="dot-grid h-full w-full" />
      </div>

      <header className="fixed inset-x-0 top-0 z-50 border-b border-white/[0.055] bg-[#080b12]/78 backdrop-blur-2xl">
        <div className="mx-auto flex h-[64px] max-w-[1300px] items-center justify-between px-5 lg:px-8">
          <Link to="/" className="focus-ring rounded" aria-label="CivicOS home">
            <Logo />
          </Link>
          <nav className="hidden items-center gap-8 lg:flex" aria-label="Primary navigation">
            <a
              href="#platform"
              className="text-[11px] font-medium text-slate-400 transition hover:text-slate-100"
            >
              Platform
            </a>
            <a
              href="#intelligence"
              className="text-[11px] font-medium text-slate-400 transition hover:text-slate-100"
            >
              Intelligence
            </a>
            <a
              href="#how-it-works"
              className="text-[11px] font-medium text-slate-400 transition hover:text-slate-100"
            >
              How it works
            </a>
            <Link
              to="/portal"
              className="text-[11px] font-medium text-slate-400 transition hover:text-slate-100"
            >
              Citizen portal
            </Link>
          </nav>
          <div className="hidden items-center gap-2.5 lg:flex">
            <button
              onClick={() => setSignInOpen(true)}
              className="focus-ring h-9 rounded-lg px-3.5 text-[11px] font-medium text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-100"
            >
              Sign in
            </button>
            <Link to="/dashboard">
              <Button
                variant="primary"
                size="md"
                trailingIcon={<ArrowUpRight className="h-3.5 w-3.5" />}
              >
                Launch Dashboard
              </Button>
            </Link>
          </div>
          <button
            onClick={() => setMobileOpen((current) => !current)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/[0.08] bg-white/[0.025] text-slate-300 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="overflow-hidden border-t border-white/[0.06] bg-[#080b12]/97 lg:hidden"
            >
              <div className="space-y-1 px-5 py-4">
                {[
                  ['Platform', '#platform'],
                  ['Intelligence', '#intelligence'],
                  ['How it works', '#how-it-works'],
                ].map(([label, href]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileOpen(false)}
                    className="block rounded-md px-2 py-2.5 text-[12px] text-slate-300 hover:bg-white/[0.04]"
                  >
                    {label}
                  </a>
                ))}
                <Link
                  to="/portal"
                  onClick={() => setMobileOpen(false)}
                  className="block rounded-md px-2 py-2.5 text-[12px] text-slate-300 hover:bg-white/[0.04]"
                >
                  Citizen portal
                </Link>
                <div className="flex gap-2 border-t border-white/[0.06] pt-3">
                  <Button
                    variant="secondary"
                    className="flex-1"
                    onClick={() => {
                      setMobileOpen(false)
                      setSignInOpen(true)
                    }}
                  >
                    Sign in
                  </Button>
                  <Link to="/dashboard" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="primary" className="w-full">
                      Launch Dashboard
                    </Button>
                  </Link>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main>
        <section className="relative mx-auto grid min-h-[760px] max-w-[1300px] items-center gap-12 px-5 pb-16 pt-[124px] lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:px-8 lg:pb-20 lg:pt-[142px]">
          <div className="relative z-10 max-w-[660px]">
            <Reveal>
              <div className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-civic-cyan/15 bg-civic-cyan/[0.04] py-1.5 pl-2 pr-3.5">
                <span className="flex h-5 items-center gap-1.5 rounded-full bg-civic-cyan/[0.1] px-2 font-mono text-[7.5px] uppercase tracking-[0.12em] text-civic-cyan">
                  <span className="relative flex h-1 w-1">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-cyan/70" />
                    <span className="relative inline-flex h-1 w-1 rounded-full bg-civic-cyan" />
                  </span>
                  Civic intelligence layer
                </span>
                <span className="font-mono text-[8px] uppercase tracking-[0.13em] text-slate-500">
                  Built for city operations
                </span>
              </div>
            </Reveal>
            <Reveal delay={0.04}>
              <h1 className="text-[42px] font-medium leading-[1.02] tracking-[-0.06em] text-slate-100 sm:text-[54px] lg:text-[61px]">
                Cities don&rsquo;t just
                <br />
                need data.
                <br />
                <span className="relative inline-block bg-gradient-to-r from-slate-50 via-[#eaf8ff] to-civic-cyan bg-clip-text text-transparent">
                  They need intelligence.
                  <svg
                    className="absolute -bottom-2 left-0 h-[7px] w-[75%]"
                    viewBox="0 0 500 7"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path d="M1 5.7C128 2 261 1.5 499 3.4" stroke="url(#hero-underline)" strokeWidth="1.2" />
                    <defs>
                      <linearGradient id="hero-underline" x1="0" y1="0" x2="1" y2="0">
                        <stop stopColor="#38BDF8" stopOpacity=".7" />
                        <stop offset=".7" stopColor="#38BDF8" stopOpacity=".15" />
                        <stop offset="1" stopColor="#38BDF8" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                  </svg>
                </span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-8 max-w-[535px] text-[13.5px] leading-[1.8] text-slate-400 sm:text-[14px]">
                CivicOS transforms everyday civic reports into actionable urban intelligence, helping
                cities identify infrastructure risks, prioritize interventions and allocate resources
                smarter.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link to="/dashboard/intelligence">
                  <Button
                    variant="primary"
                    size="lg"
                    trailingIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Explore city intelligence
                  </Button>
                </Link>
                <Link to="/portal">
                  <Button variant="secondary" size="lg" leadingIcon={<Camera className="h-4 w-4" />}>
                    Report an issue
                  </Button>
                </Link>
              </div>
            </Reveal>
            <Reveal delay={0.2}>
              <div className="mt-9 flex flex-wrap items-center gap-x-5 gap-y-2">
                {['Vision analysis', 'Spatial reasoning', 'Resource optimizer'].map((label) => (
                  <span
                    key={label}
                    className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.13em] text-slate-600"
                  >
                    <Check className="h-2.5 w-2.5 text-civic-cyan/55" />
                    {label}
                  </span>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={0.12} className="relative z-10 mx-auto w-full max-w-[570px] lg:mr-0">
            <div className="absolute -inset-6 -z-10 rounded-[28px] bg-civic-cyan/[0.035] blur-3xl" />
            <CitySignalVisual />
          </Reveal>
        </section>

        <section className="relative border-y border-white/[0.06] bg-[#0a0f18]/55">
          <div className="mx-auto max-w-[1300px] px-5 lg:px-8">
            <div className="flex items-center justify-between border-b border-white/[0.05] py-2.5">
              <span className="font-mono text-[7.5px] uppercase tracking-[0.18em] text-slate-600">
                Platform telemetry / illustrative demo dataset
              </span>
              <div className="flex items-center gap-2">
                <DemoTag />
                <span className="hidden font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-700 sm:inline">
                  30-day window
                </span>
              </div>
            </div>
            <div className="grid grid-cols-2 divide-white/[0.055] lg:grid-cols-4 lg:divide-x">
              {STATS.map((stat, index) => (
                <div
                  key={stat.label}
                  className={cn(
                    'relative py-7 lg:px-7',
                    index % 2 === 1 && 'border-l border-white/[0.055] lg:border-l-0',
                    index > 1 && 'border-t border-white/[0.055] lg:border-t-0',
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="num text-[27px] font-medium tracking-[-0.045em] text-slate-100">
                      {stat.value}
                    </span>
                    {index === 3 && (
                      <span className="rounded border border-civic-cyan/15 bg-civic-cyan/[0.04] px-1 py-0.5 font-mono text-[6.5px] uppercase tracking-[0.1em] text-civic-cyan/60">
                        Sim
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-[10px] font-medium text-slate-400">{stat.label}</div>
                  <div className="mt-1 font-mono text-[7.5px] uppercase tracking-[0.11em] text-slate-700">
                    {stat.meta}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="platform" className="relative mx-auto max-w-[1300px] px-5 py-24 lg:px-8 lg:py-28">
          <SectionHeading
            index="01"
            eyebrow="Operating model"
            title={
              <>
                From a street-level signal
                <br />
                to a city-level decision.
              </>
            }
            copy="A single loop connects citizens, field intelligence and finite city resources — with a verifiable trail behind every action."
          />

          <div className="panel overflow-hidden">
            <div className="grid divide-y divide-white/[0.06] sm:grid-cols-2 sm:divide-x lg:grid-cols-5 lg:divide-y-0">
              {STEPS.map((step, index) => {
                const Icon = step.icon
                return (
                  <Reveal
                    key={step.number}
                    delay={index * 0.04}
                    className={cn(
                      'group relative min-h-[225px] bg-white/[0.008] p-5 transition-colors duration-300 hover:bg-white/[0.02]',
                      index === 0 && 'border-t-0',
                      index < 2 && 'sm:border-t-0',
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="grid h-9 w-9 place-items-center rounded-md border border-white/[0.08] bg-white/[0.025] text-slate-400 transition group-hover:border-civic-cyan/20 group-hover:text-civic-cyan">
                        <Icon className="h-4 w-4" strokeWidth={1.6} />
                      </span>
                      <span className="num text-[10px] text-slate-700">{step.number}</span>
                    </div>
                    <h3 className="mt-8 text-[12.5px] font-medium tracking-[-0.01em] text-slate-200">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-[10.5px] leading-[1.7] text-slate-500">{step.copy}</p>
                    <span className="absolute bottom-5 left-5 right-5 h-px bg-gradient-to-r from-civic-cyan/20 via-white/[0.04] to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                  </Reveal>
                )
              })}
            </div>
            <div className="flex items-center justify-between border-t border-white/[0.06] bg-white/[0.012] px-5 py-2.5">
              <span className="font-mono text-[7.5px] uppercase tracking-[0.16em] text-slate-600">
                Report → reason → prioritize → dispatch → verify
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-civic-green/55">
                <span className="h-1 w-1 rounded-full bg-civic-green" />
                Closed-loop workflow
              </span>
            </div>
          </div>
        </section>

        <section className="relative border-y border-white/[0.055] bg-[#0a0f18]/45">
          <div className="mx-auto max-w-[1300px] px-5 py-24 lg:px-8 lg:py-28">
            <SectionHeading
              index="02"
              eyebrow="Capability stack"
              title={
                <>
                  Intelligence in
                  <br />
                  every operational layer.
                </>
              }
              copy="Purpose-built capabilities that turn fragmented reports into a coherent operating picture."
            />
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature, index) => {
                const Icon = feature.icon
                return (
                  <Reveal key={feature.title} delay={index * 0.035}>
                    <div className="group flex h-full flex-col rounded-xl border border-white/[0.07] bg-[#0d1520]/70 p-4 transition-all duration-300 hover:border-civic-cyan/[0.16] hover:bg-[#0f1a27]/80">
                      <div className="mb-3 flex items-center justify-between">
                        <span className="grid h-7 w-7 place-items-center rounded border border-white/[0.08] bg-white/[0.025] text-slate-500 transition group-hover:border-civic-cyan/20 group-hover:text-civic-cyan">
                          <Icon className="h-3.5 w-3.5" strokeWidth={1.65} />
                        </span>
                        <span className="font-mono text-[6.5px] uppercase tracking-[0.12em] text-slate-700">
                          {feature.tag}
                        </span>
                      </div>
                      <h3 className="text-[12.5px] font-medium tracking-[-0.01em] text-slate-200">
                        {feature.title}
                      </h3>
                      <p className="mt-1.5 min-h-[52px] text-[10.5px] leading-[1.65] text-slate-500">
                        {feature.copy}
                      </p>
                      <div className="mt-auto pt-3">
                        <FeatureVisual index={index} />
                      </div>
                    </div>
                  </Reveal>
                )
              })}
            </div>
          </div>
        </section>

        <section id="intelligence" className="relative mx-auto max-w-[1300px] px-5 py-24 lg:px-8 lg:py-28">
          <div className="grid items-center gap-14 lg:grid-cols-[0.88fr_1.12fr] lg:gap-20">
            <div>
              <div className="eyebrow mb-3 flex items-center gap-2.5">
                <span className="text-civic-cyan/65">03</span>
                <span className="h-px w-5 bg-civic-cyan/25" />
                City intelligence
              </div>
              <h2 className="text-[32px] font-medium leading-[1.14] tracking-[-0.045em] text-slate-100 sm:text-[38px]">
                See the pattern
                <br />
                behind the reports.
              </h2>
              <p className="mt-5 max-w-[440px] text-[12px] leading-[1.8] text-slate-500">
                CivicOS doesn&rsquo;t wait for an administrator to spot a trend. Spatial clustering,
                recurrence scoring and severity weighting reveal where the same infrastructure keeps
                failing — and explain why it matters.
              </p>
              <div className="mt-7 space-y-3.5">
                {[
                  'Recurring issue clusters across roads, drains and lighting circuits',
                  'Natural-language reasoning grounded in report evidence',
                  'Impact and confidence signals clearly separated from verified facts',
                  'One-click escalation into the resource optimizer',
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border border-civic-cyan/20 bg-civic-cyan/[0.055]">
                      <Check className="h-2 w-2 text-civic-cyan" />
                    </span>
                    <span className="text-[11px] leading-relaxed text-slate-400">{item}</span>
                  </div>
                ))}
              </div>
              <Link to="/dashboard/intelligence" className="mt-8 inline-block">
                <Button
                  variant="subtle"
                  leadingIcon={<BrainCircuit className="h-3.5 w-3.5" />}
                  trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}
                >
                  Enter the city brain
                </Button>
              </Link>
            </div>

            <Reveal className="relative">
              <div className="absolute -inset-8 -z-10 rounded-full bg-civic-cyan/[0.04] blur-3xl" />
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <BrainCircuit className="h-3.5 w-3.5 text-civic-cyan" />
                    <span className="text-[10.5px] font-medium text-slate-300">AI City Brain</span>
                    <LiveTag label="Demo insight" />
                  </div>
                  <span className="font-mono text-[7px] uppercase tracking-[0.1em] text-slate-600">
                    Priority queue / 04
                  </span>
                </div>
                <div className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-civic-rose" />
                        <span className="font-mono text-[7.5px] uppercase tracking-[0.13em] text-civic-rose/80">
                          Escalating cluster
                        </span>
                      </div>
                      <h3 className="mt-2 text-[18px] font-medium leading-snug tracking-[-0.03em] text-slate-100">
                        Recurring road failure in Sector 12
                      </h3>
                    </div>
                    <div className="shrink-0 rounded-lg border border-civic-rose/15 bg-civic-rose/[0.045] px-3 py-2 text-center">
                      <div className="num text-[20px] font-medium leading-none text-civic-rose">91</div>
                      <div className="mt-1 font-mono text-[6px] uppercase tracking-[0.1em] text-slate-600">
                        Risk index
                      </div>
                    </div>
                  </div>
                  <p className="mt-4 border-l border-civic-cyan/25 pl-3.5 text-[11px] leading-[1.75] text-slate-400">
                    Sector 12 has experienced repeated road damage reports. Multiple incidents are
                    concentrated around the same road segment. Prioritize inspection of the underlying
                    infrastructure rather than treating each report independently.
                  </p>
                  <div className="mt-4 grid grid-cols-3 gap-2">
                    {[
                      ['7', 'linked reports'],
                      ['480m', 'cluster radius'],
                      ['94%', 'model confidence'],
                    ].map(([value, label]) => (
                      <div key={label} className="rounded border border-white/[0.06] bg-white/[0.018] px-2.5 py-2">
                        <div className="num text-[13px] text-slate-200">{value}</div>
                        <div className="mt-0.5 font-mono text-[6.5px] uppercase tracking-[0.08em] text-slate-600">
                          {label}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 rounded-md border border-civic-cyan/[0.12] bg-civic-cyan/[0.025] px-3 py-2.5">
                    <div className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.12em] text-civic-cyan/65">
                      <Sparkles className="h-2.5 w-2.5" /> Recommended intervention
                    </div>
                    <p className="mt-1.5 text-[10px] leading-relaxed text-slate-500">
                      Commission a sub-base inspection across the linked segment before authorising
                      another surface patch. Treating individual potholes is likely to recur.
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.055] pt-3">
                    <span className="font-mono text-[6.5px] uppercase tracking-[0.11em] text-slate-700">
                      Simulated prediction · evidence linked
                    </span>
                    <Link
                      to="/dashboard/intelligence"
                      className="flex items-center gap-1 text-[8.5px] font-medium text-civic-cyan/80 transition hover:text-civic-cyan"
                    >
                      Inspect evidence <ChevronRight className="h-2.5 w-2.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="relative overflow-hidden border-y border-white/[0.055] bg-[#091019]">
          <div className="pointer-events-none absolute inset-0 opacity-[0.3]">
            <div className="data-grid h-full w-full" />
          </div>
          <div className="absolute left-1/2 top-0 h-[400px] w-[700px] -translate-x-1/2 rounded-full bg-civic-cyan/[0.045] blur-[100px]" />
          <div className="relative mx-auto grid max-w-[1300px] items-center gap-14 px-5 py-24 lg:grid-cols-[1.04fr_0.96fr] lg:px-8 lg:py-28">
            <Reveal>
              <div className="panel overflow-hidden">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
                  <div className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5 text-civic-cyan" />
                    <span className="text-[10.5px] font-medium text-slate-300">Resource Optimizer</span>
                  </div>
                  <span className="rounded border border-civic-green/15 bg-civic-green/[0.05] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.1em] text-civic-green/70">
                    Solver ready
                  </span>
                </div>
                <div className="grid grid-cols-3 divide-x divide-white/[0.055] border-b border-white/[0.055]">
                  {[
                    ['₹5.0M', 'total budget'],
                    ['6', 'repair crews'],
                    ['192h', 'crew capacity'],
                  ].map(([value, label]) => (
                    <div key={label} className="px-3 py-3">
                      <div className="num text-[14px] text-slate-200">{value}</div>
                      <div className="mt-1 font-mono text-[6.5px] uppercase tracking-[0.1em] text-slate-600">
                        {label}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-4 p-4">
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[9px] text-slate-500">Current allocation</span>
                      <span className="num text-[9px] text-slate-500">Impact 61</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.04]">
                        <div className="h-full w-[61%] rounded-full bg-slate-600" />
                      </div>
                      <span className="w-10 text-right font-mono text-[7.5px] text-slate-600">11 jobs</span>
                    </div>
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-[9px] text-civic-cyan">
                        <Sparkles className="h-2.5 w-2.5" /> AI-optimized allocation
                      </span>
                      <span className="num text-[9px] text-civic-cyan">Impact 88</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.04]">
                        <div className="h-full w-[88%] rounded-full bg-civic-cyan shadow-[0_0_14px_rgba(56,189,248,0.35)]" />
                      </div>
                      <span className="w-10 text-right font-mono text-[7.5px] text-civic-cyan/70">
                        19 jobs
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 border-t border-white/[0.055] pt-3">
                    {[
                      ['+44%', 'impact lift'],
                      ['+8', 'interventions'],
                      ['81%', 'budget used'],
                    ].map(([value, label]) => (
                      <div key={label}>
                        <div className="num text-[13px] text-slate-200">{value}</div>
                        <div className="mt-0.5 font-mono text-[6px] uppercase tracking-[0.08em] text-slate-600">
                          {label}
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="rounded border border-civic-amber/10 bg-civic-amber/[0.025] px-2.5 py-2">
                    <p className="text-[8px] leading-relaxed text-slate-600">
                      <span className="font-medium text-civic-amber/65">Explainable output:</span>{' '}
                      Constraint solver result, not an LLM-generated estimate. Every number is
                      reproducible from the configured budget, crew capacity and priority weights.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
            <div>
              <div className="eyebrow mb-3 flex items-center gap-2.5">
                <span className="text-civic-cyan/65">04</span>
                <span className="h-px w-5 bg-civic-cyan/25" />
                Decision layer
              </div>
              <h2 className="text-[32px] font-medium leading-[1.14] tracking-[-0.045em] text-slate-100 sm:text-[38px]">
                Allocate finite crews
                <br />
                like a mission-critical system.
              </h2>
              <p className="mt-5 max-w-[440px] text-[12px] leading-[1.8] text-slate-500">
                Severity alone is not a resource strategy. CivicOS solves budget, crew hours and public
                impact together — then explains exactly why each work order made the cut.
              </p>
              <div className="mt-7 space-y-3">
                {[
                  'Hard constraints for budget, crew hours and specialist capacity',
                  'Configurable safety, severity and population weighting',
                  'Baseline vs optimized comparison with deferred-work rationale',
                  'Plain-language narrative generated from solver output',
                ].map((item) => (
                  <div key={item} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3 w-3 shrink-0 text-civic-cyan/60" />
                    <span className="text-[11px] leading-relaxed text-slate-400">{item}</span>
                  </div>
                ))}
              </div>
              <Link to="/dashboard/optimizer" className="mt-8 inline-block">
                <Button
                  variant="primary"
                  trailingIcon={<ArrowRight className="h-3.5 w-3.5" />}
                  leadingIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
                >
                  Open resource optimizer
                </Button>
              </Link>
            </div>
          </div>
        </section>

        <section id="how-it-works" className="relative mx-auto max-w-[1300px] px-5 py-24 lg:px-8">
          <div className="panel relative overflow-hidden px-6 py-12 sm:px-10 lg:px-14 lg:py-16">
            <div className="dot-grid pointer-events-none absolute inset-0 opacity-[0.3] [mask-image:radial-gradient(ellipse_at_center,black,transparent_72%)]" />
            <div className="absolute right-0 top-0 h-[300px] w-[480px] rounded-full bg-civic-cyan/[0.055] blur-[90px]" />
            <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_auto]">
              <div>
                <div className="mb-4 flex items-center gap-2.5">
                  <span className="flex items-center gap-1.5 font-mono text-[8px] uppercase tracking-[0.13em] text-civic-green/65">
                    <span className="h-1 w-1 rounded-full bg-civic-green" />
                    Demo environment ready
                  </span>
                  <span className="h-3 w-px bg-white/10" />
                  <span className="font-mono text-[8px] uppercase tracking-[0.13em] text-slate-600">
                    No credentials required
                  </span>
                </div>
                <h2 className="max-w-[650px] text-[30px] font-medium leading-[1.15] tracking-[-0.045em] text-slate-100 sm:text-[38px]">
                  Give your city a brain.
                  <br />
                  Keep your operators in command.
                </h2>
                <p className="mt-4 max-w-[560px] text-[11.5px] leading-[1.8] text-slate-500">
                  Explore the full city operations dashboard, file a citizen report, inspect AI
                  intelligence and run a real constraint-based maintenance simulation.
                </p>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row lg:flex-col">
                <Link to="/dashboard">
                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full sm:w-auto"
                    trailingIcon={<ArrowRight className="h-4 w-4" />}
                  >
                    Launch command center
                  </Button>
                </Link>
                <Link to="/portal">
                  <Button variant="secondary" size="lg" className="w-full sm:w-auto">
                    Open citizen portal
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.06] bg-[#070a10]">
        <div className="mx-auto max-w-[1300px] px-5 py-10 lg:px-8">
          <div className="flex flex-wrap items-start justify-between gap-8">
            <div className="max-w-[300px]">
              <Logo />
              <p className="mt-4 text-[10px] leading-[1.75] text-slate-600">
                An AI-powered urban infrastructure intelligence and decision-support platform. Built as
                a functional hackathon demonstration.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-x-14 gap-y-6 sm:grid-cols-3">
              <div>
                <div className="eyebrow mb-3 text-[8px]">Platform</div>
                <div className="space-y-2">
                  {[
                    ['Command overview', '/dashboard'],
                    ['Live city map', '/dashboard/map'],
                    ['AI city brain', '/dashboard/intelligence'],
                  ].map(([label, to]) => (
                    <Link key={to} to={to} className="block text-[10px] text-slate-500 hover:text-slate-200">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
              <div>
                <div className="eyebrow mb-3 text-[8px]">Operations</div>
                <div className="space-y-2">
                  {[
                    ['Resource optimizer', '/dashboard/optimizer'],
                    ['Civic reports', '/dashboard/reports'],
                    ['Analytics', '/dashboard/analytics'],
                  ].map(([label, to]) => (
                    <Link key={to} to={to} className="block text-[10px] text-slate-500 hover:text-slate-200">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
              <div>
                <div className="eyebrow mb-3 text-[8px]">Citizens</div>
                <div className="space-y-2">
                  {[
                    ['Report an issue', '/portal'],
                    ['Track a report', '/portal?tab=track'],
                    ['Workspace settings', '/dashboard/settings'],
                  ].map(([label, to]) => (
                    <Link key={to} to={to} className="block text-[10px] text-slate-500 hover:text-slate-200">
                      {label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.055] pt-5">
            <div className="flex items-center gap-3 font-mono text-[7px] uppercase tracking-[0.12em] text-slate-700">
              <span>© 2026 CivicOS</span>
              <span className="h-2 w-px bg-white/10" />
              <span>Demo build · all metrics illustrative</span>
            </div>
            <div className="flex items-center gap-5">
              <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                <ShieldCheck className="h-2.5 w-2.5" /> No production data
              </span>
              <span className="flex items-center gap-1.5 font-mono text-[7px] uppercase tracking-[0.1em] text-slate-700">
                <Waypoints className="h-2.5 w-2.5" /> Deterministic demo engine
              </span>
            </div>
          </div>
        </div>
      </footer>

      <Modal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        eyebrow="Demo access"
        title="Choose a command identity"
        description="Authentication is simulated for this demo. Select a role to explore the platform."
        size="md"
      >
        <div className="space-y-2 p-4">
          <button
            onClick={() => enterDemo('/dashboard')}
            className="group flex w-full items-center gap-4 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5 text-left transition hover:border-civic-cyan/25 hover:bg-civic-cyan/[0.035]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-civic-cyan/15 bg-civic-cyan/[0.06] text-civic-cyan">
              <ShieldCheck className="h-4.5 w-4.5" />
            </span>
            <span className="flex-1">
              <span className="block text-[12px] font-medium text-slate-200">
                City administrator
              </span>
              <span className="mt-0.5 block text-[10px] text-slate-500">
                Command center, intelligence and optimizer access
              </span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-civic-cyan" />
          </button>
          <button
            onClick={() => enterDemo('/portal')}
            className="group flex w-full items-center gap-4 rounded-lg border border-white/[0.08] bg-white/[0.02] p-3.5 text-left transition hover:border-civic-green/25 hover:bg-civic-green/[0.03]"
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-civic-green/15 bg-civic-green/[0.05] text-civic-green">
              <MapPin className="h-4.5 w-4.5" />
            </span>
            <span className="flex-1">
              <span className="block text-[12px] font-medium text-slate-200">Citizen reporter</span>
              <span className="mt-0.5 block text-[10px] text-slate-500">
                Submit and track a civic infrastructure report
              </span>
            </span>
            <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-0.5 group-hover:text-civic-green" />
          </button>
          <div className="flex items-start gap-2 rounded-md border border-white/[0.055] bg-white/[0.012] px-3 py-2.5">
            <ShieldCheck className="mt-0.5 h-3 w-3 shrink-0 text-slate-600" />
            <p className="text-[8.5px] leading-relaxed text-slate-600">
              Production authentication is designed for JWT bearer tokens. This build runs with a local
              demo identity and does not expose secrets in the frontend.
            </p>
          </div>
        </div>
      </Modal>
    </div>
  )
}
