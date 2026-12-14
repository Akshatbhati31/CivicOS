import { NavLink } from 'react-router-dom'
import {
  BarChart3,
  BrainCircuit,
  ChevronRight,
  CircleHelp,
  Database,
  FileText,
  LayoutDashboard,
  Map,
  RotateCcw,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { useCivicData } from '@/context/CivicDataContext'
import { cn } from '@/lib/utils'

const NAV_SECTIONS = [
  {
    label: 'Operations',
    items: [
      { to: '/dashboard', label: 'Overview', icon: LayoutDashboard, end: true },
      { to: '/dashboard/map', label: 'Live City Map', icon: Map },
      { to: '/dashboard/reports', label: 'Civic Reports', icon: FileText, badge: 'open' },
    ],
  },
  {
    label: 'Intelligence',
    items: [
      { to: '/dashboard/intelligence', label: 'AI City Brain', icon: BrainCircuit, signal: true },
      { to: '/dashboard/optimizer', label: 'Resource Optimizer', icon: SlidersHorizontal },
      { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'System',
    items: [{ to: '/dashboard/settings', label: 'Settings', icon: Settings }],
  },
]

export function AdminSidebar({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { issues, resetDemo } = useCivicData()
  const openCount = issues.filter((issue) => issue.status !== 'Resolved').length

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/60 backdrop-blur-sm transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[240px] flex-col border-r border-white/[0.065] bg-[#080d15]/95 backdrop-blur-2xl transition-transform duration-300 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[62px] shrink-0 items-center justify-between px-5">
          <NavLink to="/" className="focus-ring rounded" aria-label="CivicOS home">
            <Logo />
          </NavLink>
          <button
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 hover:bg-white/5 hover:text-slate-200 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-3 mb-4 rounded-lg border border-white/[0.07] bg-white/[0.022] p-3">
          <div className="flex items-start justify-between">
            <div>
              <div className="eyebrow mb-1.5">Active command</div>
              <div className="flex items-center gap-2 text-[12px] font-medium text-slate-200">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-green/60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-green" />
                </span>
                Bengaluru Metro
              </div>
              <div className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.12em] text-slate-600">
                BLR-01 · Metro core
              </div>
            </div>
            <span className="rounded border border-civic-cyan/15 bg-civic-cyan/[0.05] px-1.5 py-0.5 font-mono text-[7.5px] uppercase tracking-[0.12em] text-civic-cyan/70">
              Live
            </span>
          </div>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="mb-5">
              <div className="mb-1.5 px-2.5 font-mono text-[8px] uppercase tracking-[0.2em] text-slate-600">
                {section.label}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={'end' in item && item.end}
                      onClick={onClose}
                      className={({ isActive }) =>
                        cn(
                          'focus-ring group relative flex h-[35px] items-center gap-2.5 rounded-md px-2.5 text-[11.5px] font-medium transition-all duration-150',
                          isActive
                            ? 'bg-civic-cyan/[0.075] text-slate-100'
                            : 'text-slate-500 hover:bg-white/[0.035] hover:text-slate-300',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span className="absolute -left-3 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r bg-civic-cyan shadow-[0_0_10px_rgba(56,189,248,0.65)]" />
                          )}
                          <Icon
                            className={cn(
                              'h-[15px] w-[15px] shrink-0 transition-colors',
                              isActive ? 'text-civic-cyan' : 'text-slate-600 group-hover:text-slate-400',
                            )}
                            strokeWidth={1.7}
                          />
                          <span className="flex-1">{item.label}</span>
                          {'badge' in item && item.badge === 'open' && (
                            <span
                              className={cn(
                                'min-w-[20px] rounded px-1 py-0.5 text-center font-mono text-[8.5px]',
                                isActive
                                  ? 'bg-civic-cyan/15 text-civic-cyan'
                                  : 'bg-white/[0.05] text-slate-500',
                              )}
                            >
                              {openCount}
                            </span>
                          )}
                          {'signal' in item && item.signal && (
                            <span className="relative flex h-1.5 w-1.5">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-cyan/50" />
                              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-cyan/80" />
                            </span>
                          )}
                          {isActive && !('badge' in item) && !('signal' in item) && (
                            <ChevronRight className="h-3 w-3 text-civic-cyan/50" />
                          )}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="shrink-0 space-y-2 border-t border-white/[0.06] p-3">
          <div className="rounded-lg border border-civic-amber/[0.12] bg-civic-amber/[0.035] p-2.5">
            <div className="flex items-center gap-2">
              <Database className="h-3 w-3 text-civic-amber/70" />
              <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-civic-amber/70">
                Demo environment
              </span>
            </div>
            <p className="mt-1.5 text-[9.5px] leading-relaxed text-slate-600">
              Deterministic sample data. No production systems connected.
            </p>
            <button
              onClick={resetDemo}
              className="focus-ring mt-2 flex items-center gap-1.5 rounded text-[9px] font-medium text-slate-500 transition hover:text-slate-300"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              Restore seed data
            </button>
          </div>
          <div className="flex items-center justify-between px-1 py-1">
            <div className="flex items-center gap-1.5">
              <ShieldCheck className="h-3 w-3 text-civic-green/65" />
              <span className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                Engine nominal
              </span>
            </div>
            <button
              className="text-slate-600 transition hover:text-slate-300"
              aria-label="Help and documentation"
              title="Help and documentation"
            >
              <CircleHelp className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
