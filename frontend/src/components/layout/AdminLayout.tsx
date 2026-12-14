import { useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AdminSidebar } from './AdminSidebar'
import { AdminTopbar } from './AdminTopbar'

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()

  return (
    <div className="min-h-screen bg-ink-950">
      <div
        className="pointer-events-none fixed inset-0 z-0 opacity-60"
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 75% -5%, rgba(27,52,77,0.22), transparent 60%), radial-gradient(ellipse 45% 40% at 15% 105%, rgba(56,189,248,0.035), transparent 65%)',
        }}
      />
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="relative z-10 min-h-screen lg:pl-[240px]">
        <AdminTopbar onMenu={() => setSidebarOpen(true)} />
        <main className="mx-auto w-full max-w-[1680px] px-4 pb-10 pt-5 sm:px-5 lg:px-7">
          <div key={location.pathname} className="page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}
