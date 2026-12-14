import { useRef, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react'
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion'
import { cn } from '@/lib/utils'

const OVERVIEW_EASE = [0.16, 1, 0.3, 1] as const

const SPRING_CONFIG = {
  stiffness: 150,
  damping: 26,
  mass: 0.25,
}

/**
 * Hero wrapper that starts crystal-clear at scroll=0 and smoothly dissolves
 * with subtle blur, scale, and parallax drift as the user scrolls past it.
 */
export function CinematicHeroSection({
  id,
  children,
  className,
}: {
  id?: string
  children: ReactNode
  className?: string
}) {
  const ref = useRef<HTMLElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start start', 'end start'],
  })
  const smooth = useSpring(scrollYProgress, SPRING_CONFIG)

  const opacity = useTransform(smooth, [0, 0.32, 0.92], [1, 1, 0.14])
  const scale = useTransform(smooth, [0, 0.32, 0.95], [1, 1, 0.955])
  const y = useTransform(smooth, [0, 0.32, 0.95], [0, 0, -34])
  const blurValue = useTransform(smooth, [0, 0.35, 0.95], [0, 0, 7])
  const filter = useMotionTemplate`blur(${blurValue}px)`

  if (shouldReduceMotion) {
    return (
      <section id={id} ref={ref} className={className}>
        {children}
      </section>
    )
  }

  return (
    <section id={id} ref={ref} className={cn('relative', className)}>
      <motion.div
        style={{ opacity, scale, y, filter, willChange: 'transform, opacity, filter' }}
        className="w-full"
      >
        {children}
      </motion.div>
    </section>
  )
}

/**
 * Bidirectional scroll-triggered cinematic section:
 * - Enters viewport softly blurred, scaled down, and translucent, resolving into sharp focus.
 * - Stays crisp across the reading zone (14% - 86% traversal).
 * - Exits smoothly with gentle fade, scale, and blur as the next section enters.
 * Works identically in both scroll directions.
 */
export function CinematicSection({
  id,
  children,
  className,
  innerClassName,
  maxBlur = 7,
}: {
  id?: string
  children: ReactNode
  className?: string
  innerClassName?: string
  maxBlur?: number
}) {
  const ref = useRef<HTMLElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const smooth = useSpring(scrollYProgress, SPRING_CONFIG)

  const opacity = useTransform(smooth, [0, 0.14, 0.86, 1], [0.16, 1, 1, 0.16])
  const scale = useTransform(smooth, [0, 0.14, 0.86, 1], [0.965, 1, 1, 0.97])
  const y = useTransform(smooth, [0, 0.14, 0.86, 1], [36, 0, 0, -28])
  const blurValue = useTransform(
    smooth,
    [0, 0.15, 0.85, 1],
    [maxBlur, 0, 0, Math.max(4, maxBlur - 1)],
  )
  const filter = useMotionTemplate`blur(${blurValue}px)`

  if (shouldReduceMotion) {
    return (
      <section id={id} ref={ref} className={className}>
        <div className={innerClassName}>{children}</div>
      </section>
    )
  }

  return (
    <section id={id} ref={ref} className={cn('relative', className)}>
      <motion.div
        style={{ opacity, scale, y, filter, willChange: 'transform, opacity, filter' }}
        className={innerClassName}
      >
        {children}
      </motion.div>
    </section>
  )
}

/**
 * Bidirectional scroll-triggered element reveal with subtle blur-to-focus.
 * Re-triggers smoothly when scrolling back up or down without viewport-edge jitter.
 */
export function ScrollBlurReveal({
  children,
  className,
  delay = 0,
  yOffset = 18,
  once = false,
}: {
  children: ReactNode
  className?: string
  delay?: number
  yOffset?: number
  once?: boolean
}) {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>
  }

  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: yOffset, scale: 0.985, filter: 'blur(5px)' }}
      whileInView={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
      viewport={{ once, amount: 0.12 }}
      transition={{ duration: 0.56, delay, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  )
}

/**
 * Subtle vertical parallax layer for ambient glows, grids, and visual centerpieces.
 */
export function ParallaxLayer({
  children,
  className,
  range = [-28, 28],
}: {
  children: ReactNode
  className?: string
  range?: [number, number]
}) {
  const ref = useRef<HTMLDivElement>(null)
  const shouldReduceMotion = useReducedMotion()

  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  })
  const y = useTransform(scrollYProgress, [0, 1], range)

  if (shouldReduceMotion) {
    return (
      <div ref={ref} className={className}>
        {children}
      </div>
    )
  }

  return (
    <div ref={ref} className={className}>
      <motion.div style={{ y, willChange: 'transform' }} className="h-full w-full">
        {children}
      </motion.div>
    </div>
  )
}

/**
 * Interactive glass surface with pointer-tracking volumetric spotlight.
 * Updates CSS custom properties directly to avoid React re-renders.
 */
export function SpotlightSurface({
  children,
  className,
  onMouseMove,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  const handleMouseMove = (event: MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    event.currentTarget.style.setProperty('--mx', `${event.clientX - rect.left}px`)
    event.currentTarget.style.setProperty('--my', `${event.clientY - rect.top}px`)
    onMouseMove?.(event)
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className={cn('spotlight-card panel-interactive', className)}
      {...props}
    >
      {children}
    </div>
  )
}

/**
 * Top hair-thin scroll progress bar showing continuous position across the page.
 */
export function ScrollProgressBar({ className }: { className?: string }) {
  const shouldReduceMotion = useReducedMotion()
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 })

  if (shouldReduceMotion) return null

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className={cn(
        'pointer-events-none fixed left-0 right-0 top-0 z-[60] h-[2px] origin-left bg-gradient-to-r from-civic-cyan via-civic-indigo to-civic-green shadow-[0_0_12px_rgba(56,189,248,0.6)]',
        className,
      )}
    />
  )
}

/**
 * Shared state/tab transition matching Overview and AdminLayout blur-to-focus transitions.
 */
export function OverviewPresence({
  motionKey,
  children,
  className,
}: {
  motionKey: string
  children: ReactNode
  className?: string
}) {
  const shouldReduceMotion = useReducedMotion()

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>
  }

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={motionKey}
        initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -6, filter: 'blur(3px)' }}
        transition={{ duration: 0.24, ease: OVERVIEW_EASE }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}
