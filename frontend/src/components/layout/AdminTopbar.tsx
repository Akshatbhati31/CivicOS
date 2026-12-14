import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  Check,
  ChevronDown,
  Globe,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  Search,
  Settings,
  X,
} from 'lucide-react'
import { Logo } from '@/components/brand/Logo'
import { CommandPalette } from '@/components/layout/CommandPalette'
import { AuthModal } from '@/components/auth/AuthModal'
import { useAuth } from '@/context/AuthContext'
import { useCivicData } from '@/context/CivicDataContext'
import { cn, relativeTime } from '@/lib/utils'

const PRIMARY_NAV = [
  { to: '/dashboard', label: 'Overview', end: true },
  { to: '/dashboard/map', label: 'City Intelligence', end: false },
  { to: '/dashboard/reports', label: 'Reports', end: false },
  { to: '/dashboard/intelligence', label: 'AI Insights', end: false },
  { to: '/dashboard/optimizer', label: 'Resources', end: false },
  { to: '/dashboard/analytics', label: 'Analytics', end: false },
]

function DropdownPortal({
  anchorRef,
  open,
  align = 'left',
  width = 240,
  onClose,
  children,
}: {
  anchorRef: React.RefObject<HTMLElement | null>
  open: boolean
  align?: 'left' | 'right'
  width?: number
  onClose: () => void
  children: React.ReactNode
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  })

  useEffect(() => {
    if (!open) return
    const update = () => {
      const el = anchorRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vw = window.innerWidth
      let left = align === 'right' ? rect.right - width : rect.left
      left = Math.max(12, Math.min(left, vw - width - 12))
      setCoords({ top: rect.bottom + 10, left })
    }
    update()
    window.addEventListener('resize', update)
    window.addEventListener('scroll', update, true)
    return () => {
      window.removeEventListener('resize', update)
      window.removeEventListener('scroll', update, true)
    }
  }, [open, anchorRef, align, width])

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (
        panelRef.current?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return
      }
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, anchorRef, onClose])

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          initial={{ opacity: 0, y: 6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          style={{ top: coords.top, left: coords.left, width }}
          className="fixed z-[80] rounded-2xl border border-[#E6E4DD] bg-white p-1.5 shadow-[0_18px_40px_-14px_rgba(20,20,19,0.18)]"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

export function AdminTopbar() {
  const location = useLocation()
  const { user, isAuthenticated, logout } = useAuth()
  const {
    city,
    availableAreas,
    selectedArea,
    setSelectedArea,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useCivicData()

  const [paletteOpen, setPaletteOpen] = useState(false)
  const [authOpen, setAuthOpen] = useState(false)
  const [areaOpen, setAreaOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  const areaRef = useRef<HTMLButtonElement>(null)
  const notifRef = useRef<HTMLButtonElement>(null)
  const profileRef = useRef<HTMLButtonElement>(null)

  const unreadCount = notifications.filter((n) => !n.read).length
  const displayName = user?.full_name ?? 'Aditya Sharma'
  const displayEmail = user?.email ?? 'a.sharma@urbantiq.io'
  const initials = displayName
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  useEffect(() => {
    setMobileOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      <header className="sticky top-4 z-40 mx-auto max-w-[1380px] px-4 sm:px-6 lg:px-10">
        <div className="flex h-[58px] items-center justify-between gap-3 rounded-full border border-[#E6E4DD] bg-white/85 px-3.5 shadow-float backdrop-blur-xl sm:px-5">
          {/* Left: Brand + Area Selector */}
          <div className="flex items-center gap-3">
            <Link to="/" className="focus-ring rounded-full py-1">
              <Logo size="sm" />
            </Link>

            <span className="hidden h-4 w-px bg-[#E6E4DD] sm:block" />

            <button
              ref={areaRef}
              type="button"
              onClick={() => {
                setAreaOpen((v) => !v)
                setNotifOpen(false)
                setProfileOpen(false)
              }}
              className="focus-ring hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium text-[#44403C] transition-colors hover:bg-[#EFEDE7] hover:text-[#141413] sm:inline-flex"
            >
              <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>
                {!selectedArea || selectedArea === 'All Areas'
                  ? `${city.name} · All`
                  : selectedArea}
              </span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 text-[#78716C] transition-transform',
                  areaOpen && 'rotate-180',
                )}
              />
            </button>
          </div>

          {/* Center: 6 Floating Primary Destinations */}
          <nav
            aria-label="Primary workspace navigation"
            className="hidden items-center gap-0.5 lg:flex"
          >
            {PRIMARY_NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative rounded-full px-3.5 py-1.5 text-[13.5px] font-medium transition-colors',
                    isActive
                      ? 'text-white'
                      : 'text-[#57534E] hover:text-[#141413]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="urbantiq-floating-nav-pill"
                        transition={{
                          type: 'spring',
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-full bg-[#141413]"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right: Search, Notifications, Contextual Profile */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Search workspace"
              className="focus-ring inline-flex h-8 items-center gap-2 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] px-3 text-xs text-[#57534E] transition-colors hover:border-[#D4D1C7] hover:text-[#141413]"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded bg-white px-1.5 py-0.5 font-mono text-[10px] text-[#78716C] shadow-sm sm:inline">
                ⌘K
              </kbd>
            </button>

            <button
              ref={notifRef}
              type="button"
              onClick={() => {
                setNotifOpen((v) => !v)
                setAreaOpen(false)
                setProfileOpen(false)
              }}
              aria-label="Notifications"
              className="focus-ring relative inline-flex h-8 w-8 items-center justify-center rounded-full text-[#57534E] transition-colors hover:bg-[#EFEDE7] hover:text-[#141413]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#0D9488] ring-2 ring-white" />
              )}
            </button>

            <button
              ref={profileRef}
              type="button"
              onClick={() => {
                setProfileOpen((v) => !v)
                setAreaOpen(false)
                setNotifOpen(false)
              }}
              className="focus-ring inline-flex items-center gap-2 rounded-full border border-[#E6E4DD] bg-[#FAF9F6] py-1 pl-1 pr-2.5 text-xs font-medium text-[#141413] transition-colors hover:border-[#D4D1C7]"
            >
              <span className="grid h-6 w-6 place-items-center rounded-full bg-[#0D9488] text-[11px] font-semibold text-white">
                {initials}
              </span>
              <span className="hidden max-w-[110px] truncate sm:inline">
                {displayName}
              </span>
              <ChevronDown
                className={cn(
                  'h-3 w-3 text-[#78716C] transition-transform',
                  profileOpen && 'rotate-180',
                )}
              />
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle menu"
              className="focus-ring inline-flex h-8 w-8 items-center justify-center rounded-full text-[#57534E] hover:bg-[#EFEDE7] lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Mobile Floating Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="mt-2 rounded-2xl border border-[#E6E4DD] bg-white p-2 shadow-float lg:hidden"
            >
              <div className="grid grid-cols-2 gap-1">
                {PRIMARY_NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        'rounded-xl px-3 py-2 text-xs font-medium transition-colors',
                        isActive
                          ? 'bg-[#141413] text-white'
                          : 'text-[#57534E] hover:bg-[#EFEDE7] hover:text-[#141413]',
                      )
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Area Selector Dropdown */}
      <DropdownPortal
        anchorRef={areaRef}
        open={areaOpen}
        align="left"
        width={230}
        onClose={() => setAreaOpen(false)}
      >
        <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#78716C]">
          {city.name} Sectors
        </div>
        <div className="max-h-64 overflow-y-auto">
          <button
            type="button"
            onClick={() => {
              setSelectedArea(null)
              setAreaOpen(false)
            }}
            className={cn(
              'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
              !selectedArea || selectedArea === 'All Areas'
                ? 'bg-[#0D9488]/10 font-medium text-[#0F766E]'
                : 'text-[#44403C] hover:bg-[#F6F5F0]',
            )}
          >
            <span>All Metro Sectors</span>
            {(!selectedArea || selectedArea === 'All Areas') && (
              <Check className="h-3.5 w-3.5 text-[#0D9488]" />
            )}
          </button>
          {availableAreas.map((area) => {
            const active = selectedArea === area.name
            return (
              <button
                key={area.name}
                type="button"
                onClick={() => {
                  setSelectedArea(area.name)
                  setAreaOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition-colors',
                  active
                    ? 'bg-[#0D9488]/10 font-medium text-[#0F766E]'
                    : 'text-[#44403C] hover:bg-[#F6F5F0]',
                )}
              >
                <span>{area.name}</span>
                {active && <Check className="h-3.5 w-3.5 text-[#0D9488]" />}
              </button>
            )
          })}
        </div>
      </DropdownPortal>

      {/* Notifications Dropdown */}
      <DropdownPortal
        anchorRef={notifRef}
        open={notifOpen}
        align="right"
        width={320}
        onClose={() => setNotifOpen(false)}
      >
        <div className="flex items-center justify-between border-b border-[#E6E4DD] px-3 py-2">
          <span className="text-xs font-semibold text-[#141413]">
            Activity Alerts
          </span>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-[11px] font-medium text-[#0D9488] hover:underline"
            >
              Mark all read
            </button>
          )}
        </div>
        <div className="max-h-72 divide-y divide-[#EFEDE7] overflow-y-auto">
          {notifications.slice(0, 6).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => markNotificationRead(item.id)}
              className={cn(
                'flex w-full flex-col gap-0.5 px-3 py-2.5 text-left transition-colors hover:bg-[#FAF9F6]',
                !item.read && 'bg-[#0D9488]/[0.04]',
              )}
            >
              <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#141413]">
                <span className="truncate">{item.title}</span>
                <span className="shrink-0 text-[11px] text-[#78716C]">
                  {relativeTime(item.time)}
                </span>
              </div>
              <p className="line-clamp-2 text-[11.5px] text-[#57534E]">
                {item.description}
              </p>
            </button>
          ))}
        </div>
      </DropdownPortal>

      {/* Contextual Profile & Settings Dropdown */}
      <DropdownPortal
        anchorRef={profileRef}
        open={profileOpen}
        align="right"
        width={240}
        onClose={() => setProfileOpen(false)}
      >
        <div className="border-b border-[#E6E4DD] px-3 py-2.5">
          <div className="text-xs font-semibold text-[#141413]">
            {displayName}
          </div>
          <div className="truncate text-[11px] text-[#78716C]">
            {displayEmail}
          </div>
        </div>
        <div className="py-1">
          <Link
            to="/dashboard/settings"
            onClick={() => setProfileOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#44403C] transition-colors hover:bg-[#F6F5F0] hover:text-[#141413]"
          >
            <Settings className="h-3.5 w-3.5 text-[#78716C]" />
            Settings & Integrations
          </Link>
          <Link
            to="/portal"
            onClick={() => setProfileOpen(false)}
            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-[#44403C] transition-colors hover:bg-[#F6F5F0] hover:text-[#141413]"
          >
            <Globe className="h-3.5 w-3.5 text-[#78716C]" />
            Citizen Portal
          </Link>
          {isAuthenticated ? (
            <button
              type="button"
              onClick={() => {
                logout()
                setProfileOpen(false)
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#BE123C] transition-colors hover:bg-[#E11D48]/[0.06]"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setProfileOpen(false)
                setAuthOpen(true)
              }}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-[#0F766E] transition-colors hover:bg-[#0D9488]/[0.08]"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Sign in to backend
            </button>
          )}
        </div>
      </DropdownPortal>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
      />
      <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
    </>
  )
}
