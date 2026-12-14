import { NavLink, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BarChart3,
  BrainCircuit,
  ChevronRight,
  Database,
  FileText,
  LayoutDashboard,
  Map,
  Settings,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { useAuth } from '@/context/AuthContext'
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
  const { issues, isLiveBackend, backendIssuesCount } = useCivicData()
  const { backendReachable, databaseReady } = useAuth()
  const navigate = useNavigate()
  const openCount = issues.filter((issue) => issue.status !== 'Resolved').length

  return (
    <>
      <div
        className={cn(
          'fixed inset-0 z-40 bg-black/65 backdrop-blur-sm transition-opacity lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-white/[0.08] bg-[#060913]/95 backdrop-blur-2xl transition-transform duration-300 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-[68px] shrink-0 items-center justify-between px-5">
          <NavLink to="/" className="focus-ring rounded" aria-label="URBANTIQ home">
            <Logo />
          </NavLink>
          <button
            onClick={onClose}
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto px-3.5 pt-3">
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} className="mb-7">
              <div className="mb-2.5 px-3 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                {section.label}
              </div>
              <div className="space-y-1.5">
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
                          'focus-ring group relative flex h-[42px] items-center gap-3 rounded-xl px-3 text-[14.5px] font-medium transition-all duration-150',
                          isActive
                            ? 'text-white'
                            : 'text-slate-400 hover:bg-white/[0.045] hover:text-slate-100',
                        )
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId="sidebar-active-bg"
                              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
                              className="absolute inset-0 -z-10 rounded-xl border border-civic-cyan/25 bg-gradient-to-r from-civic-cyan/[0.14] to-civic-indigo/[0.07] shadow-[0_0_28px_-12px_rgba(34,211,238,0.55)]"
                            />
                          )}
                          {isActive && (
                            <span className="absolute -left-3.5 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r bg-civic-cyan shadow-[0_0_12px_rgba(34,211,238,0.85)]" />
                          )}
                          <Icon
                            className={cn(
                              'h-[18px] w-[18px] shrink-0 transition-colors',
                              isActive
                                ? 'text-civic-cyan'
                                : 'text-slate-400 group-hover:text-slate-200',
                            )}
                            strokeWidth={1.8}
                          />
                          <span className="flex-1 truncate">{item.label}</span>
                          {'badge' in item && item.badge === 'open' && (
                            <span
                              className={cn(
                                'min-w-[26px] rounded-md px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold',
                                isActive
                                  ? 'bg-civic-cyan/20 text-civic-cyan'
                                  : 'bg-white/[0.07] text-slate-300',
                              )}
                            >
                              {openCount}
                            </span>
                          )}
                          {'signal' in item && item.signal && (
                            <span className="relative flex h-2 w-2">
                              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-cyan/60" />
                              <span className="relative inline-flex h-2 w-2 rounded-full bg-civic-cyan" />
                            </span>
                          )}
                          {isActive && !('badge' in item) && !('signal' in item) && (
                            <ChevronRight className="h-4 w-4 text-civic-cyan/70" />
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

        <div className="shrink-0 border-t border-white/[0.07] px-4 py-3.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              navigate('/dashboard/settings')
            }}
            className="focus-ring flex w-full items-center justify-between gap-2.5 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3 py-2.5 text-left transition hover:border-civic-cyan/25 hover:bg-white/[0.045]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <Database
                className={cn(
                  'h-4 w-4 shrink-0',
                  isLiveBackend ? 'text-civic-green' : backendReachable ? 'text-civic-cyan' : 'text-civic-amber',
                )}
              />
              <div className="min-w-0">
                <div className="truncate font-mono text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-200">
                  {isLiveBackend ? 'PostgreSQL synced' : databaseReady ? 'API Ready' : 'Demo mode'}
                </div>
                <div className="truncate text-[11.5px] text-slate-400">
                  {isLiveBackend ? `${backendIssuesCount} DB rows` : `${openCount} open in scope`}
                </div>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
          </button>
        </div>
      </aside>
    </>
  )
}
