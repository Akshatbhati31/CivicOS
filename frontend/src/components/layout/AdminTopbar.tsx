import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  Command,
  ExternalLink,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
} from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import { CommandPalette } from './CommandPalette'
import { useCivicData } from '@/context/CivicDataContext'
import { useClickOutside } from '@/hooks/useClickOutside'
import { cn, formatDate, relativeTime } from '@/lib/utils'
import { SEVERITY_META } from '@/data/constants'

function CityClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const time = new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'Asia/Kolkata',
  }).format(now)
  return <span className="font-mono text-[9.5px] tabular-nums text-slate-500">{time} IST</span>
}

export function AdminTopbar({ onMenu }: { onMenu: () => void }) {
  const { notifications, markNotificationRead, markAllNotificationsRead } = useCivicData()
  const [commandOpen, setCommandOpen] = useState(false)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [cityOpen, setCityOpen] = useState(false)
  const notificationRef = useRef<HTMLDivElement>(null)
  const profileRef = useRef<HTMLDivElement>(null)
  const cityRef = useRef<HTMLDivElement>(null)
  const navigate = useNavigate()
  const unread = notifications.filter((notification) => !notification.read).length

  useClickOutside(notificationRef, () => setNotificationOpen(false), notificationOpen)
  useClickOutside(profileRef, () => setProfileOpen(false), profileOpen)
  useClickOutside(cityRef, () => setCityOpen(false), cityOpen)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((current) => !current)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  return (
    <>
      <header className="sticky top-0 z-30 flex h-[58px] items-center justify-between gap-4 border-b border-white/[0.065] bg-[#080d15]/84 px-4 backdrop-blur-2xl sm:px-5 lg:px-7">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            onClick={onMenu}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-white/[0.05] hover:text-slate-100 lg:hidden"
            aria-label="Open navigation"
          >
            <Menu className="h-4 w-4" />
          </button>

          <div className="relative" ref={cityRef}>
            <button
              onClick={() => setCityOpen((current) => !current)}
              className="focus-ring flex h-8 items-center gap-2 rounded-md border border-transparent px-1.5 text-left transition hover:border-white/[0.07] hover:bg-white/[0.025]"
            >
              <span className="grid h-6 w-6 place-items-center rounded border border-civic-cyan/15 bg-civic-cyan/[0.055] text-civic-cyan/80">
                <Building2 className="h-3 w-3" strokeWidth={1.8} />
              </span>
              <span className="hidden sm:block">
                <span className="block text-[10.5px] font-medium leading-tight text-slate-200">
                  Bengaluru <span className="text-slate-600">/</span> Metro Core
                </span>
                <span className="mt-0.5 flex items-center gap-1 font-mono text-[7.5px] uppercase tracking-[0.14em] text-slate-600">
                  <span className="h-1 w-1 rounded-full bg-civic-green" />
                  Command active · BLR-01
                </span>
              </span>
              <ChevronDown className="hidden h-3 w-3 text-slate-600 sm:block" />
            </button>
            {cityOpen && (
              <div className="absolute left-0 top-10 w-[285px] rounded-lg border border-white/[0.09] bg-[#0c1420]/98 p-2 shadow-[0_24px_70px_-10px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
                <div className="px-2 pb-2 pt-1 font-mono text-[8px] uppercase tracking-[0.16em] text-slate-600">
                  Command scope
                </div>
                <div className="rounded-md border border-civic-cyan/15 bg-civic-cyan/[0.045] p-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-[11.5px] font-medium text-slate-100">
                        Bengaluru · Metro Core
                      </div>
                      <div className="mt-1 text-[9px] text-slate-500">
                        12 operational areas · 133 demo reports
                      </div>
                    </div>
                    <Check className="h-3.5 w-3.5 text-civic-cyan" />
                  </div>
                </div>
                <div className="mt-1.5 flex items-center justify-between rounded-md px-2.5 py-2 text-[10px] text-slate-600">
                  <span>Additional cities</span>
                  <span className="rounded border border-white/[0.06] px-1.5 py-0.5 font-mono text-[7px] uppercase">
                    Demo scope
                  </span>
                </div>
                <div className="mt-1 border-t border-white/[0.05] px-2 pt-2 text-[9px] leading-relaxed text-slate-600">
                  City switching and live Neon regions are disabled in the deterministic demo
                  environment.
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          <div className="mr-1 hidden items-center gap-2 xl:flex">
            <span className="text-[10px] text-slate-500">{formatDate(new Date().toISOString())}</span>
            <span className="h-3 w-px bg-white/[0.08]" />
            <CityClock />
          </div>
          <div className="mr-1 hidden items-center gap-1.5 sm:flex">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-civic-green/50" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-civic-green" />
            </span>
            <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-slate-500">
              Systems nominal
            </span>
          </div>

          <button
            onClick={() => setCommandOpen(true)}
            className="focus-ring hidden h-8 w-[190px] items-center gap-2 rounded-md border border-white/[0.07] bg-white/[0.022] px-2.5 text-slate-500 transition hover:border-white/[0.12] hover:text-slate-300 md:flex"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="flex-1 text-left text-[10px]">Search city signals…</span>
            <span className="flex items-center gap-0.5 rounded border border-white/[0.08] px-1 py-0.5 font-mono text-[7.5px]">
              <Command className="h-2 w-2" />K
            </span>
          </button>
          <IconButton
            label="Search"
            className="md:hidden"
            onClick={() => setCommandOpen(true)}
          >
            <Search className="h-3.5 w-3.5" />
          </IconButton>

          <div className="relative" ref={notificationRef}>
            <IconButton
              label="Notifications"
              onClick={() => setNotificationOpen((current) => !current)}
              className={cn(notificationOpen && 'bg-white/[0.06] text-slate-100')}
            >
              <Bell className="h-4 w-4" />
              {unread > 0 && (
                <span className="absolute right-1 top-1 grid h-[13px] min-w-[13px] place-items-center rounded-full border border-[#080d15] bg-civic-rose px-0.5 font-mono text-[7px] font-semibold text-white">
                  {unread}
                </span>
              )}
            </IconButton>
            {notificationOpen && (
              <div className="absolute right-0 top-10 w-[min(360px,calc(100vw-24px))] overflow-hidden rounded-lg border border-white/[0.09] bg-[#0c1420]/98 shadow-[0_24px_70px_-10px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
                <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-medium text-slate-200">Signal feed</span>
                    <span className="rounded bg-civic-cyan/[0.08] px-1.5 py-0.5 font-mono text-[7.5px] text-civic-cyan">
                      {unread} new
                    </span>
                  </div>
                  <button
                    onClick={markAllNotificationsRead}
                    className="text-[9px] text-slate-500 transition hover:text-slate-300"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="max-h-[350px] overflow-y-auto">
                  {notifications.map((notification) => (
                    <button
                      key={notification.id}
                      onClick={() => {
                        markNotificationRead(notification.id)
                        if (notification.href) navigate(notification.href)
                        setNotificationOpen(false)
                      }}
                      className={cn(
                        'flex w-full gap-2.5 border-b border-white/[0.04] px-3.5 py-3 text-left transition last:border-0 hover:bg-white/[0.025]',
                        !notification.read && 'bg-civic-cyan/[0.018]',
                      )}
                    >
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor:
                            notification.severity === 'info'
                              ? '#38BDF8'
                              : SEVERITY_META[notification.severity].color,
                          opacity: notification.read ? 0.3 : 1,
                        }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-start justify-between gap-2">
                          <span className="text-[10.5px] font-medium leading-snug text-slate-200">
                            {notification.title}
                          </span>
                          <span className="shrink-0 font-mono text-[7.5px] text-slate-600">
                            {notification.time}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[9.5px] leading-relaxed text-slate-500">
                          {notification.description}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="border-t border-white/[0.06] bg-white/[0.012] px-3.5 py-2">
                  <span className="font-mono text-[7.5px] uppercase tracking-[0.12em] text-slate-600">
                    Demo notification stream · {relativeTime(new Date().toISOString())}
                  </span>
                </div>
              </div>
            )}
          </div>

          <span className="hidden h-5 w-px bg-white/[0.07] sm:block" />

          <div className="relative" ref={profileRef}>
            <button
              onClick={() => setProfileOpen((current) => !current)}
              className="focus-ring flex items-center gap-2 rounded-md px-1 py-1 transition hover:bg-white/[0.035]"
              aria-label="Administrator menu"
            >
              <span className="relative grid h-7 w-7 place-items-center rounded-full border border-white/[0.12] bg-gradient-to-br from-[#1b2a3f] to-[#0e1724] text-[9px] font-medium tracking-[0.02em] text-slate-300">
                AS
                <span className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-[#080d15] bg-civic-green" />
              </span>
              <span className="hidden text-left lg:block">
                <span className="block text-[10px] font-medium leading-tight text-slate-300">
                  Aditya Sharma
                </span>
                <span className="mt-0.5 block font-mono text-[7.5px] uppercase tracking-[0.08em] text-slate-600">
                  City Ops Lead
                </span>
              </span>
              <ChevronDown className="hidden h-3 w-3 text-slate-600 lg:block" />
            </button>
            {profileOpen && (
              <div className="absolute right-0 top-10 w-[245px] overflow-hidden rounded-lg border border-white/[0.09] bg-[#0c1420]/98 p-1.5 shadow-[0_24px_70px_-10px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
                <div className="border-b border-white/[0.06] px-2.5 py-2.5">
                  <div className="text-[11px] font-medium text-slate-200">Aditya Sharma</div>
                  <div className="mt-0.5 text-[9px] text-slate-500">a.sharma@civicos.demo</div>
                  <div className="mt-2 inline-flex items-center gap-1 rounded border border-civic-cyan/15 bg-civic-cyan/[0.05] px-1.5 py-0.5 font-mono text-[7px] uppercase tracking-[0.12em] text-civic-cyan/75">
                    Administrator · Demo tenant
                  </div>
                </div>
                <Link
                  to="/dashboard/settings"
                  onClick={() => setProfileOpen(false)}
                  className="mt-1 flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[10.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
                >
                  <Settings className="h-3.5 w-3.5" /> Workspace settings
                </Link>
                <Link
                  to="/portal"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[10.5px] text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
                >
                  <UserRound className="h-3.5 w-3.5" /> Citizen portal
                  <ExternalLink className="ml-auto h-2.5 w-2.5 text-slate-700" />
                </Link>
                <div className="my-1 h-px bg-white/[0.06]" />
                <Link
                  to="/"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[10.5px] text-slate-500 transition hover:bg-white/[0.04] hover:text-slate-200"
                >
                  <LogOut className="h-3.5 w-3.5" /> Sign out of demo
                </Link>
              </div>
            )}
          </div>
        </div>
      </header>

      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />
    </>
  )
}
