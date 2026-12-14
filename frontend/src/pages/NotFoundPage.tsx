import { Link } from 'react-router-dom'
import { ArrowLeft, LayoutDashboard, MapPin, SearchX } from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { Button } from '@/components/ui/Button'
import { DemoTag } from '@/components/ui/Badge'

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-ink-950">
      <div
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 55% 45% at 50% 10%, rgba(56,189,248,0.07), transparent 65%), radial-gradient(ellipse 40% 40% at 80% 90%, rgba(129,140,248,0.045), transparent 65%)',
        }}
      />
      <div className="data-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden="true" />

      <header className="relative z-10 flex items-center justify-between px-5 py-5 sm:px-8">
        <Link to="/" className="focus-ring rounded-lg" aria-label="CivicOS home">
          <Logo />
        </Link>
        <DemoTag />
      </header>

      <main className="relative z-10 flex flex-1 items-center justify-center px-5 py-10">
        <div className="w-full max-w-xl text-center">
          <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.025] text-civic-cyan">
            <SearchX className="h-6 w-6" strokeWidth={1.6} />
          </div>
          <div className="font-mono text-[9px] uppercase tracking-[0.3em] text-slate-600">
            Error 404 · sector not found
          </div>
          <h1 className="mt-3 text-[32px] font-medium leading-tight tracking-[-0.05em] text-slate-50 sm:text-[40px]">
            This signal is off the map.
          </h1>
          <p className="mx-auto mt-3 max-w-md text-[12px] leading-relaxed text-slate-500">
            The route you requested does not exist in the CivicOS demo environment. Return to the
            command center or open the citizen portal to file a report.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Link to="/dashboard">
              <Button variant="primary" leadingIcon={<LayoutDashboard className="h-3.5 w-3.5" />}>
                Command center
              </Button>
            </Link>
            <Link to="/">
              <Button variant="secondary" leadingIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
                Back to landing
              </Button>
            </Link>
            <Link to="/portal">
              <Button variant="ghost" leadingIcon={<MapPin className="h-3.5 w-3.5" />}>
                Citizen portal
              </Button>
            </Link>
          </div>
          <div className="mt-10 flex items-center justify-center gap-3 border-t border-white/[0.055] pt-5 font-mono text-[7.5px] uppercase tracking-[0.14em] text-slate-700">
            <span>BLR-01 / Metro Core</span>
            <span className="h-2.5 w-px bg-white/[0.08]" />
            <span>Deterministic demo environment</span>
          </div>
        </div>
      </main>
    </div>
  )
}
