import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { MotionConfig } from 'framer-motion'
import { Route, Routes, useLocation } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { CustomCursor } from '@/components/motion/CustomCursor'
import { Logo } from '@/components/brand/Logo'
import { PageSkeleton } from '@/components/ui/States'
import { LandingPage } from '@/pages/LandingPage'

const CitizenPortalPage = lazy(() =>
  import('@/pages/CitizenPortalPage').then((module) => ({ default: module.CitizenPortalPage })),
)
const DashboardOverview = lazy(() =>
  import('@/pages/DashboardOverview').then((module) => ({ default: module.DashboardOverview })),
)
const LiveMapPage = lazy(() =>
  import('@/pages/LiveMapPage').then((module) => ({ default: module.LiveMapPage })),
)
const ReportsPage = lazy(() =>
  import('@/pages/ReportsPage').then((module) => ({ default: module.ReportsPage })),
)
const IssueDetailPage = lazy(() =>
  import('@/pages/IssueDetailPage').then((module) => ({ default: module.IssueDetailPage })),
)
const CityBrainPage = lazy(() =>
  import('@/pages/CityBrainPage').then((module) => ({ default: module.CityBrainPage })),
)
const OptimizerPage = lazy(() =>
  import('@/pages/OptimizerPage').then((module) => ({ default: module.OptimizerPage })),
)
const AnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((module) => ({ default: module.AnalyticsPage })),
)
const SettingsPage = lazy(() =>
  import('@/pages/SettingsPage').then((module) => ({ default: module.SettingsPage })),
)
const NotFoundPage = lazy(() =>
  import('@/pages/NotFoundPage').then((module) => ({ default: module.NotFoundPage })),
)

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function FullScreenFallback() {
  return (
    <div className="grid min-h-screen place-items-center bg-ink-950">
      <div className="flex flex-col items-center gap-4">
        <Logo />
        <div className="flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.2em] text-zinc-400">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-civic-cyan" />
          Loading URBANTIQ
        </div>
      </div>
    </div>
  )
}

function LazyPage({
  children,
  fullScreen = false,
}: {
  children: ReactNode
  fullScreen?: boolean
}) {
  return (
    <Suspense fallback={fullScreen ? <FullScreenFallback /> : <PageSkeleton />}>
      {children}
    </Suspense>
  )
}

function App() {
  return (
    <MotionConfig reducedMotion="user">
      <CustomCursor />
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route
          path="/portal"
          element={
            <LazyPage fullScreen>
              <CitizenPortalPage />
            </LazyPage>
          }
        />
        <Route path="/dashboard" element={<AdminLayout />}>
          <Route
            index
            element={
              <LazyPage>
                <DashboardOverview />
              </LazyPage>
            }
          />
          <Route
            path="map"
            element={
              <LazyPage>
                <LiveMapPage />
              </LazyPage>
            }
          />
          <Route
            path="reports"
            element={
              <LazyPage>
                <ReportsPage />
              </LazyPage>
            }
          />
          <Route
            path="reports/:issueId"
            element={
              <LazyPage>
                <IssueDetailPage />
              </LazyPage>
            }
          />
          <Route
            path="intelligence"
            element={
              <LazyPage>
                <CityBrainPage />
              </LazyPage>
            }
          />
          <Route
            path="optimizer"
            element={
              <LazyPage>
                <OptimizerPage />
              </LazyPage>
            }
          />
          <Route
            path="analytics"
            element={
              <LazyPage>
                <AnalyticsPage />
              </LazyPage>
            }
          />
          <Route
            path="settings"
            element={
              <LazyPage>
                <SettingsPage />
              </LazyPage>
            }
          />
        </Route>
        <Route
          path="*"
          element={
            <LazyPage fullScreen>
              <NotFoundPage />
            </LazyPage>
          }
        />
      </Routes>
    </MotionConfig>
  )
}

export default App
