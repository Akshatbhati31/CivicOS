import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { AdminTopbar } from './AdminTopbar'

export function AdminLayout() {
  const location = useLocation()
  const reducedMotion = useReducedMotion()

  return (
    <div className="min-h-screen bg-[#F6F5F0] text-[#141413]">
      <AdminTopbar />

      <main className="relative z-10 mx-auto w-full max-w-[1380px] px-4 pb-20 pt-8 sm:px-6 lg:px-10">
        {reducedMotion ? (
          <Outlet />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -6, filter: 'blur(3px)' }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
            >
              <Outlet />
            </motion.div>
          </AnimatePresence>
        )}
      </main>
    </div>
  )
}
