import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Database,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  MapPin,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  UserPlus,
  UserRound,
} from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/context/AuthContext'
import { ApiError } from '@/lib/api'
import { cn } from '@/lib/utils'

export function AuthModal({
  open,
  onClose,
  defaultTab = 'login',
  redirectTo,
}: {
  open: boolean
  onClose: () => void
  defaultTab?: 'login' | 'register'
  redirectTo?: string
}) {
  const {
    apiUrl,
    backendReachable,
    databaseReady,
    authReady,
    user,
    isAuthenticated,
    login,
    register,
    logout,
    setDemoIdentity,
  } = useAuth()
  const navigate = useNavigate()

  const [tab, setTab] = useState<'login' | 'register'>(defaultTab)
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const canUseBackendAuth = Boolean(apiUrl && backendReachable && authReady && databaseReady)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setSuccess('')

    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    if (tab === 'register' && fullName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.')
      return
    }

    setSubmitting(true)
    try {
      const signedInUser =
        tab === 'login'
          ? await login(email, password)
          : await register(email, fullName, password)
      setSuccess(`Authenticated as ${signedInUser.full_name} (${signedInUser.role}).`)
      window.setTimeout(() => {
        onClose()
        if (redirectTo) {
          navigate(redirectTo)
        } else if (signedInUser.role === 'admin' || signedInUser.role === 'operator') {
          navigate('/dashboard')
        } else {
          navigate('/portal')
        }
      }, 450)
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.detail)
      } else {
        setError('Unable to reach the authentication service.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  const enterDemo = (identity: 'admin' | 'citizen', destination: string) => {
    setDemoIdentity(identity)
    onClose()
    navigate(destination)
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow={canUseBackendAuth ? 'JWT authentication · live API' : 'Access gateway'}
      title={isAuthenticated ? 'Active session' : 'Sign in to URBANTIQ'}
      description={
        canUseBackendAuth
          ? 'Authenticate with your URBANTIQ account to persist complaints and workflows to Neon PostgreSQL.'
          : 'Sign in with a configured backend, or explore immediately in deterministic demo mode.'
      }
      size="md"
    >
      <div className="space-y-4 p-5">
        {isAuthenticated && user ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-xl border border-civic-cyan/20 bg-civic-cyan/[0.05] p-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-civic-cyan/30 bg-civic-cyan/10 text-civic-cyan">
                <UserRound className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-[15px] font-medium text-white">{user.full_name}</div>
                <div className="truncate text-[13px] text-slate-300">{user.email}</div>
                <div className="mt-1.5 inline-flex items-center gap-1.5 rounded-md border border-civic-green/30 bg-civic-green/10 px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-civic-green">
                  <CheckCircle2 className="h-3 w-3" /> {user.role} · JWT verified
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  onClose()
                  navigate(user.role === 'citizen' ? '/portal' : '/dashboard')
                }}
              >
                Continue to {user.role === 'citizen' ? 'Citizen Portal' : 'Command Center'}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  logout()
                  setSuccess('')
                }}
              >
                Sign out
              </Button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-white/[0.025] px-3.5 py-2.5 text-[12.5px]">
              <div className="flex items-center gap-2 text-slate-300">
                <Database
                  className={cn(
                    'h-4 w-4 shrink-0',
                    canUseBackendAuth ? 'text-civic-green' : 'text-civic-amber',
                  )}
                />
                <span>
                  {canUseBackendAuth
                    ? 'FastAPI JWT + PostgreSQL connected'
                    : apiUrl
                      ? backendReachable
                        ? 'Backend reachable — JWT or DATABASE_URL not configured on server'
                        : 'Backend URL configured but unreachable'
                      : 'Running in local deterministic demo mode (VITE_API_URL not set)'}
                </span>
              </div>
              <span
                className={cn(
                  'shrink-0 rounded-md border px-2 py-0.5 font-mono text-[11px] uppercase tracking-[0.07em]',
                  canUseBackendAuth
                    ? 'border-civic-green/30 bg-civic-green/10 text-civic-green'
                    : 'border-civic-amber/25 bg-civic-amber/10 text-civic-amber',
                )}
              >
                {canUseBackendAuth ? 'Live' : 'Demo'}
              </span>
            </div>

            {canUseBackendAuth && (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.09] bg-ink-950/70 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('login')
                      setError('')
                    }}
                    className={cn(
                      'flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13.5px] font-medium transition',
                      tab === 'login'
                        ? 'bg-civic-cyan/15 text-civic-cyan'
                        : 'text-slate-400 hover:text-slate-200',
                    )}
                  >
                    <LogIn className="h-4 w-4" /> Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('register')
                      setError('')
                    }}
                    className={cn(
                      'flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13.5px] font-medium transition',
                      tab === 'register'
                        ? 'bg-civic-cyan/15 text-civic-cyan'
                        : 'text-slate-400 hover:text-slate-200',
                    )}
                  >
                    <UserPlus className="h-4 w-4" /> Create account
                  </button>
                </div>

                {tab === 'register' && (
                  <label className="block space-y-1.5">
                    <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-slate-300">
                      Full name
                    </span>
                    <div className="relative">
                      <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Aarav Mehta"
                        className="civic-input pl-10"
                        autoComplete="name"
                      />
                    </div>
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-slate-300">
                    Email address
                  </span>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="operator@city.gov"
                      className="civic-input pl-10"
                      autoComplete="email"
                    />
                  </div>
                </label>

                <label className="block space-y-1.5">
                  <span className="text-[12px] font-medium uppercase tracking-[0.09em] text-slate-300">
                    Password
                  </span>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="civic-input pl-10"
                      autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
                    />
                  </div>
                </label>

                {error && (
                  <div className="flex items-start gap-2 rounded-lg border border-civic-rose/30 bg-civic-rose/[0.09] px-3.5 py-2.5 text-[13px] text-civic-rose">
                    <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div className="flex items-start gap-2 rounded-lg border border-civic-green/30 bg-civic-green/[0.09] px-3.5 py-2.5 text-[13px] text-civic-green">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{success}</span>
                  </div>
                )}

                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full"
                  loading={submitting}
                  leadingIcon={!submitting ? <KeyRound className="h-4 w-4" /> : undefined}
                >
                  {tab === 'login' ? 'Sign in with JWT' : 'Register citizen account'}
                </Button>
              </form>
            )}

            <div className={cn('space-y-2.5', canUseBackendAuth && 'border-t border-white/[0.07] pt-4')}>
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.09em] text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 text-civic-cyan" /> Instant demo access
                </span>
                <span>No credentials required</span>
              </div>
              <button
                type="button"
                onClick={() => enterDemo('admin', '/dashboard')}
                className="group flex w-full items-center gap-3.5 rounded-xl border border-white/[0.09] bg-white/[0.025] p-3.5 text-left transition hover:border-civic-cyan/35 hover:bg-civic-cyan/[0.06]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-civic-cyan/25 bg-civic-cyan/[0.09] text-civic-cyan">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[14.5px] font-medium text-slate-100">
                    City administrator (demo)
                  </span>
                  <span className="mt-0.5 block text-[12.5px] text-slate-400">
                    Command center, AI City Brain and OR-Tools optimizer
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-civic-cyan" />
              </button>
              <button
                type="button"
                onClick={() => enterDemo('citizen', '/portal')}
                className="group flex w-full items-center gap-3.5 rounded-xl border border-white/[0.09] bg-white/[0.025] p-3.5 text-left transition hover:border-civic-green/35 hover:bg-civic-green/[0.05]"
              >
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-civic-green/25 bg-civic-green/[0.09] text-civic-green">
                  <MapPin className="h-4.5 w-4.5" />
                </span>
                <span className="flex-1">
                  <span className="block text-[14.5px] font-medium text-slate-100">
                    Citizen reporter (demo)
                  </span>
                  <span className="mt-0.5 block text-[12.5px] text-slate-400">
                    Submit an infrastructure signal and track resolution
                  </span>
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-civic-green" />
              </button>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}
