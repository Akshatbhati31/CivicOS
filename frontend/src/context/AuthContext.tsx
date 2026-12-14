import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  ApiError,
  fetchCurrentUser,
  fetchHealth,
  fetchIntegrationsStatus,
  getApiUrl,
  loginUser,
  registerUser,
  setApiUrlOverride,
  updateUser,
} from '@/lib/api'
import type {
  BackendHealthResponse,
  BackendUser,
  IntegrationStatusResponse,
} from '@/data/types'

const TOKEN_KEY = 'civic-os.auth-token.v1'
const DEMO_ROLE_KEY = 'civic-os.demo-role.v1'

export type DemoIdentity = 'admin' | 'citizen'

interface AuthContextValue {
  apiUrl: string | null
  token: string | null
  user: BackendUser | null
  isAuthenticated: boolean
  isLoading: boolean
  demoIdentity: DemoIdentity
  setDemoIdentity: (identity: DemoIdentity) => void
  backendHealth: BackendHealthResponse | null
  integrationsStatus: IntegrationStatusResponse | null
  backendReachable: boolean
  databaseReady: boolean
  authReady: boolean
  geminiReady: boolean
  refreshBackendStatus: (probe?: boolean) => Promise<void>
  updateApiEndpoint: (url: string | null) => Promise<void>
  login: (email: string, password: string) => Promise<BackendUser>
  register: (email: string, fullName: string, password: string) => Promise<BackendUser>
  logout: () => void
  updateProfile: (payload: {
    email?: string
    full_name?: string
    password?: string
  }) => Promise<BackendUser>
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

function readStoredDemoRole(): DemoIdentity {
  try {
    const value = window.localStorage.getItem(DEMO_ROLE_KEY)
    return value === 'citizen' ? 'citizen' : 'admin'
  } catch {
    return 'admin'
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [apiUrl, setApiUrl] = useState<string | null>(getApiUrl)
  const [token, setToken] = useState<string | null>(readStoredToken)
  const [user, setUser] = useState<BackendUser | null>(null)
  const [isLoading, setIsLoading] = useState<boolean>(Boolean(readStoredToken() && getApiUrl()))
  const [demoIdentity, setDemoIdentityState] = useState<DemoIdentity>(readStoredDemoRole)
  const [backendHealth, setBackendHealth] = useState<BackendHealthResponse | null>(null)
  const [integrationsStatus, setIntegrationsStatus] = useState<IntegrationStatusResponse | null>(null)

  const setDemoIdentity = useCallback((identity: DemoIdentity) => {
    setDemoIdentityState(identity)
    try {
      window.localStorage.setItem(DEMO_ROLE_KEY, identity)
    } catch {
      // Ignore storage failures.
    }
  }, [])

  const persistToken = useCallback((nextToken: string | null) => {
    setToken(nextToken)
    try {
      if (nextToken) {
        window.localStorage.setItem(TOKEN_KEY, nextToken)
      } else {
        window.localStorage.removeItem(TOKEN_KEY)
      }
    } catch {
      // Ignore storage failures.
    }
  }, [])

  const refreshBackendStatus = useCallback(async (probe = false) => {
    const currentUrl = getApiUrl()
    setApiUrl(currentUrl)
    if (!currentUrl) {
      setBackendHealth(null)
      setIntegrationsStatus(null)
      return
    }
    try {
      const [health, integrations] = await Promise.all([
        fetchHealth(),
        fetchIntegrationsStatus(probe),
      ])
      setBackendHealth(health)
      setIntegrationsStatus(integrations)
    } catch {
      setBackendHealth(null)
      setIntegrationsStatus(null)
    }
  }, [])

  useEffect(() => {
    void refreshBackendStatus(false)
  }, [refreshBackendStatus])

  useEffect(() => {
    if (!apiUrl || !token) {
      setUser(null)
      setIsLoading(false)
      return
    }
    let cancelled = false
    setIsLoading(true)
    fetchCurrentUser(token)
      .then((me) => {
        if (!cancelled) {
          setUser(me)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            persistToken(null)
          }
          setUser(null)
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [apiUrl, token, persistToken])

  const updateApiEndpoint = useCallback(
    async (url: string | null) => {
      setApiUrlOverride(url)
      const nextUrl = getApiUrl()
      setApiUrl(nextUrl)
      if (!nextUrl) {
        persistToken(null)
        setUser(null)
        setBackendHealth(null)
        setIntegrationsStatus(null)
        return
      }
      await refreshBackendStatus(true)
    },
    [persistToken, refreshBackendStatus],
  )

  const login = useCallback(
    async (email: string, password: string): Promise<BackendUser> => {
      const response = await loginUser({ email: email.trim(), password })
      persistToken(response.access_token)
      setUser(response.user)
      return response.user
    },
    [persistToken],
  )

  const register = useCallback(
    async (email: string, fullName: string, password: string): Promise<BackendUser> => {
      await registerUser({
        email: email.trim(),
        full_name: fullName.trim(),
        password,
      })
      return login(email, password)
    },
    [login],
  )

  const logout = useCallback(() => {
    persistToken(null)
    setUser(null)
  }, [persistToken])

  const updateProfile = useCallback(
    async (payload: { email?: string; full_name?: string; password?: string }) => {
      if (!token || !user) {
        throw new ApiError(401, 'Sign in to update your account profile.')
      }
      const updated = await updateUser(token, user.id, payload)
      setUser(updated)
      return updated
    },
    [token, user],
  )

  const backendReachable = backendHealth !== null
  const databaseReady = Boolean(
    backendHealth?.database?.configured &&
      (backendHealth.database.status === 'reachable' ||
        backendHealth.database.status === 'configured'),
  )
  const authReady = Boolean(backendHealth?.auth?.configured)
  const geminiReady = Boolean(backendHealth?.ai?.configured)

  const value = useMemo<AuthContextValue>(
    () => ({
      apiUrl,
      token,
      user,
      isAuthenticated: Boolean(token && user),
      isLoading,
      demoIdentity,
      setDemoIdentity,
      backendHealth,
      integrationsStatus,
      backendReachable,
      databaseReady,
      authReady,
      geminiReady,
      refreshBackendStatus,
      updateApiEndpoint,
      login,
      register,
      logout,
      updateProfile,
    }),
    [
      apiUrl,
      token,
      user,
      isLoading,
      demoIdentity,
      setDemoIdentity,
      backendHealth,
      integrationsStatus,
      backendReachable,
      databaseReady,
      authReady,
      geminiReady,
      refreshBackendStatus,
      updateApiEndpoint,
      login,
      register,
      logout,
      updateProfile,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used inside AuthProvider')
  }
  return context
}
