import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BrainCircuit, Cpu, MapPin, ShieldCheck } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'
import {
  CinematicHeroSection,
  ScrollBlurReveal,
  ScrollProgressBar,
} from '@/components/motion/CinematicScroll'
import { useCivicData } from '@/context/CivicDataContext'
import { averageResolution, cityRiskIndex, resolutionSlaRate } from '@/lib/intelligence'
import { buildCityTrend } from '@/lib/analytics'
import { formatNumber } from '@/lib/utils'

const PIPELINE_STEPS = [
  {
    id: 'capture',
    step: '01',
    title: 'Capture',
    summary:
      'Citizens and field sensors submit geotagged infrastructure reports with photo evidence directly through the Citizen Portal.',
    endpoint: 'POST /api/complaints',
  },
  {
    id: 'classify',
    step: '02',
    title: 'Classify',
    summary:
      'Gemini structured analysis scores severity, estimates repair effort, and validates category taxonomy automatically.',
    endpoint: 'POST /api/analyze',
  },
  {
    id: 'cluster',
    step: '03',
    title: 'Cluster',
    summary:
      'Spatial intelligence detects recurring failure zones and ward-level momentum before backlogs compound.',
    endpoint: 'GET /api/complaints',
  },
  {
    id: 'allocate',
    step: '04',
    title: 'Allocate',
    summary:
      'OR-Tools CP-SAT optimises crew shifts, travel windows, and municipal budget ceilings into an actionable dispatch plan.',
    endpoint: 'POST /api/optimize',
  },
]

export function LandingPage() {
  const { issues, teams } = useCivicData()
  const [activeStep, setActiveStep] = useState(0)

  const open = useMemo(
    () => issues.filter((issue) => issue.status !== 'Resolved'),
    [issues],
  )
  const trend14 = useMemo(() => buildCityTrend(issues, 14), [issues])
  const risk = useMemo(() => cityRiskIndex(issues, trend14), [issues, trend14])
  const sla = useMemo(() => resolutionSlaRate(issues), [issues])
  const avgRes = useMemo(() => averageResolution(issues), [issues])

  const currentStep = PIPELINE_STEPS[activeStep]

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#141413]">
      <ScrollProgressBar />

      {/* Floating Editorial Header */}
      <header className="sticky top-4 z-40 mx-auto max-w-[1260px] px-4 sm:px-6 lg:px-8">
        <div className="flex h-[58px] items-center justify-between rounded-full border border-[#E6E4DD] bg-white/85 px-4 shadow-float backdrop-blur-xl sm:px-6">
          <Link to="/" className="focus-ring rounded-full py-1">
            <Logo size="sm" showTagline />
          </Link>

          <nav className="hidden items-center gap-6 text-[13.5px] font-medium text-[#57534E] md:flex">
            <a href="#pipeline" className="transition-colors hover:text-[#141413]">
              Architecture
            </a>
            <a href="#capabilities" className="transition-colors hover:text-[#141413]">
              Capabilities
            </a>
            <Link to="/portal" className="transition-colors hover:text-[#141413]">
              Citizen Portal
            </Link>
          </nav>

          <div className="flex items-center gap-2">
            <Link to="/portal">
              <Button variant="ghost" size="sm">
                Report issue
              </Button>
            </Link>
            <Link to="/dashboard">
              <Button variant="primary" size="sm">
                Open workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="mx-auto max-w-[1260px] px-4 pb-24 pt-16 sm:px-6 lg:px-8 lg:pt-24">
        <CinematicHeroSection>
          <div className="max-w-4xl">
            <div className="eyebrow inline-flex items-center gap-2 rounded-full border border-[#0D9488]/25 bg-[#0D9488]/[0.07] px-3.5 py-1 text-[#0F766E]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
              Urban Intelligence Platform
            </div>

            <h1 className="mt-6 font-display text-[clamp(2.5rem,5.5vw,4.5rem)] font-bold leading-[1.03] tracking-[-0.04em] text-[#141413]">
              Calm, decisive intelligence for modern{' '}
              <span className="text-[#0D9488]">city infrastructure.</span>
            </h1>

            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-[#57534E]">
              URBANTIQ unifies citizen reporting, Gemini AI triage, spatial
              hotspot detection, and OR-Tools crew scheduling into one editorial
              operating workspace.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link to="/dashboard">
                <Button variant="primary" size="lg">
                  Enter URBANTIQ Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/portal">
                <Button variant="secondary" size="lg">
                  Launch Citizen Portal
                </Button>
              </Link>
            </div>
          </div>

          {/* Open Live Typographic Telemetry Strip */}
          <div className="mt-16 grid grid-cols-2 divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] py-7 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
            <div className="px-5 py-2 first:pl-0">
              <div className="text-xs font-medium text-[#78716C]">
                Active Signals
              </div>
              <div className="stat-value mt-2">{formatNumber(open.length)}</div>
              <div className="mt-1 text-xs text-[#57534E]">
                Tracked across metro wards
              </div>
            </div>
            <div className="px-5 py-2">
              <div className="text-xs font-medium text-[#78716C]">
                City Risk Index
              </div>
              <div className="stat-value mt-2 text-[#0D9488]">{risk}/100</div>
              <div className="mt-1 text-xs text-[#57534E]">
                Composite severity score
              </div>
            </div>
            <div className="px-5 py-2">
              <div className="text-xs font-medium text-[#78716C]">
                SLA Compliance
              </div>
              <div className="stat-value mt-2 text-[#059669]">{sla}%</div>
              <div className="mt-1 text-xs text-[#57534E]">
                {avgRes.toFixed(1)}h mean resolution
              </div>
            </div>
            <div className="px-5 py-2">
              <div className="text-xs font-medium text-[#78716C]">
                Field Crews
              </div>
              <div className="stat-value mt-2">{teams.length}</div>
              <div className="mt-1 text-xs text-[#57534E]">
                OR-Tools shift scheduled
              </div>
            </div>
          </div>
        </CinematicHeroSection>

        {/* Interactive 4-Stage Pipeline */}
        <ScrollBlurReveal>
          <section id="pipeline" className="mt-24">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="eyebrow">Operational Loop</div>
                <h2 className="heading-section mt-2">
                  From street signal to verified field closure
                </h2>
              </div>
              <span className="font-mono text-xs text-[#78716C]">
                FastAPI + PostgreSQL + Gemini + OR-Tools
              </span>
            </div>

            <div className="mt-8 grid gap-8 lg:grid-cols-12">
              <div className="divide-y divide-[#E6E4DD] border-y border-[#E6E4DD] lg:col-span-5">
                {PIPELINE_STEPS.map((item, idx) => {
                  const active = idx === activeStep
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`flex w-full items-center justify-between gap-4 px-2 py-4 text-left transition-colors ${
                        active ? 'text-[#141413]' : 'text-[#78716C] hover:text-[#141413]'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <span
                          className={`font-mono text-xs font-semibold ${
                            active ? 'text-[#0D9488]' : 'text-[#A8A29E]'
                          }`}
                        >
                          {item.step}
                        </span>
                        <span className="font-display text-lg font-semibold">
                          {item.title}
                        </span>
                      </div>
                      <ArrowRight
                        className={`h-4 w-4 transition-transform ${
                          active ? 'translate-x-1 text-[#0D9488]' : 'opacity-30'
                        }`}
                      />
                    </button>
                  )
                })}
              </div>

              <div className="flex flex-col justify-between rounded-3xl border border-[#E6E4DD] bg-white p-8 shadow-panel lg:col-span-7">
                <div>
                  <div className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-[#0D9488]">
                    Stage {currentStep.step} · {currentStep.title}
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-semibold text-[#141413]">
                    {currentStep.summary}
                  </h3>
                </div>
                <div className="mt-8 flex items-center justify-between border-t border-[#EFEDE7] pt-5">
                  <code className="rounded-full bg-[#FAF9F6] px-3.5 py-1.5 font-mono text-xs text-[#0F766E] ring-1 ring-[#E6E4DD]">
                    {currentStep.endpoint}
                  </code>
                  <Link
                    to="/dashboard"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#141413] hover:text-[#0D9488]"
                  >
                    Inspect live workspace
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </ScrollBlurReveal>

        {/* Capabilities */}
        <ScrollBlurReveal delay={0.05}>
          <section id="capabilities" className="mt-24">
            <div className="eyebrow">Core Modules</div>
            <h2 className="heading-section mt-2">
              Designed for clarity under operational load
            </h2>

            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {[
                {
                  icon: MapPin,
                  title: 'Spatial Intelligence',
                  desc: 'High-contrast CartoDB Positron topography with real-time clustering, severity filtering, and ward boundaries.',
                  to: '/dashboard/map',
                },
                {
                  icon: BrainCircuit,
                  title: 'AI Pattern Synthesis',
                  desc: 'Structured Gemini severity triage paired with deterministic hotspot clustering and an urban reasoning assistant.',
                  to: '/dashboard/intelligence',
                },
                {
                  icon: Cpu,
                  title: 'Constraint Optimization',
                  desc: 'OR-Tools CP-SAT crew shift scheduling under explicit budget ceilings, shift hours, and weighted safety priorities.',
                  to: '/dashboard/optimizer',
                },
              ].map((card) => (
                <Link
                  key={card.title}
                  to={card.to}
                  className="panel-interactive flex flex-col justify-between p-7"
                >
                  <div>
                    <div className="grid h-10 w-10 place-items-center rounded-2xl bg-[#0D9488]/10 text-[#0D9488]">
                      <card.icon className="h-5 w-5" />
                    </div>
                    <h3 className="mt-5 font-display text-lg font-semibold text-[#141413]">
                      {card.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
                      {card.desc}
                    </p>
                  </div>
                  <div className="mt-6 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488]">
                    Explore module
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </ScrollBlurReveal>

        {/* Footer */}
        <footer className="mt-24 flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E4DD] pt-8 text-xs text-[#78716C]">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span>·</span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
              PostgreSQL & FastAPI Integrated
            </span>
          </div>
          <div className="flex items-center gap-5">
            <Link to="/dashboard" className="hover:text-[#141413]">
              Workspace
            </Link>
            <Link to="/portal" className="hover:text-[#141413]">
              Citizen Portal
            </Link>
            <Link to="/dashboard/settings" className="hover:text-[#141413]">
              Settings
            </Link>
          </div>
        </footer>
      </main>
    </div>
  )
}
