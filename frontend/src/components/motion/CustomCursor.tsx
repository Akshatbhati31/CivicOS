import { useEffect, useRef, useState } from 'react'

type CursorVariant = 'default' | 'interactive' | 'text'

const INTERACTIVE_SELECTOR =
  'a, button, [role="button"], summary, label[for], [data-cursor="interactive"]'
const TEXT_INPUT_SELECTOR =
  'input:not([type="button"]):not([type="submit"]):not([type="checkbox"]):not([type="radio"]), textarea, select, [contenteditable="true"]'

export function CustomCursor() {
  const dotRef = useRef<HTMLDivElement>(null)
  const ringRef = useRef<HTMLDivElement>(null)
  const [enabled, setEnabled] = useState(false)
  const [visible, setVisible] = useState(false)
  const [variant, setVariant] = useState<CursorVariant>('default')
  const [pressed, setPressed] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    const coarse = window.matchMedia('(pointer: coarse)').matches
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (coarse || reduced || 'ontouchstart' in window) {
      setEnabled(false)
      return
    }
    setEnabled(true)

    const target = { x: window.innerWidth / 2, y: window.innerHeight / 2 }
    const dotPos = { x: target.x, y: target.y }
    const ringPos = { x: target.x, y: target.y }
    let magneticEl: HTMLElement | null = null
    let rafId = 0

    const onMove = (e: MouseEvent) => {
      target.x = e.clientX
      target.y = e.clientY
      setVisible(true)

      const el = e.target as HTMLElement | null
      if (!el) return

      if (el.closest(TEXT_INPUT_SELECTOR)) {
        setVariant('text')
        if (magneticEl) {
          magneticEl.style.transform = ''
          magneticEl = null
        }
        return
      }

      const interactive = el.closest(INTERACTIVE_SELECTOR) as HTMLElement | null
      if (interactive) {
        setVariant('interactive')
        const mag = interactive.closest('[data-magnetic]') as HTMLElement | null
        if (magneticEl && magneticEl !== mag) {
          magneticEl.style.transform = ''
        }
        magneticEl = mag
        if (mag) {
          const rect = mag.getBoundingClientRect()
          const dx = (e.clientX - (rect.left + rect.width / 2)) * 0.14
          const dy = (e.clientY - (rect.top + rect.height / 2)) * 0.14
          mag.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`
        }
      } else {
        setVariant('default')
        if (magneticEl) {
          magneticEl.style.transform = ''
          magneticEl = null
        }
      }
    }

    const onLeave = () => {
      setVisible(false)
      if (magneticEl) {
        magneticEl.style.transform = ''
        magneticEl = null
      }
    }

    const onDown = () => setPressed(true)
    const onUp = () => setPressed(false)

    const tick = () => {
      dotPos.x += (target.x - dotPos.x) * 0.42
      dotPos.y += (target.y - dotPos.y) * 0.42
      ringPos.x += (target.x - ringPos.x) * 0.16
      ringPos.y += (target.y - ringPos.y) * 0.16

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${dotPos.x}px, ${dotPos.y}px, 0)`
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPos.x}px, ${ringPos.y}px, 0)`
      }
      rafId = window.requestAnimationFrame(tick)
    }

    window.addEventListener('mousemove', onMove, { passive: true })
    document.addEventListener('mouseleave', onLeave)
    window.addEventListener('mousedown', onDown, { passive: true })
    window.addEventListener('mouseup', onUp, { passive: true })
    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseleave', onLeave)
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('mouseup', onUp)
      if (magneticEl) {
        magneticEl.style.transform = ''
      }
    }
  }, [])

  if (!enabled) return null

  const ringSize =
    variant === 'interactive' ? (pressed ? 40 : 46) : pressed ? 24 : 30
  const dotSize = variant === 'interactive' ? 4 : 6
  const hideForText = variant === 'text' || !visible

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[9999] overflow-hidden"
    >
      {/* Trailing Outer Ring */}
      <div
        ref={ringRef}
        style={{
          width: ringSize,
          height: ringSize,
          marginLeft: -ringSize / 2,
          marginTop: -ringSize / 2,
          opacity: hideForText ? 0 : variant === 'interactive' ? 0.9 : 0.45,
          borderColor:
            variant === 'interactive'
              ? 'rgba(13, 148, 136, 0.65)'
              : 'rgba(20, 20, 19, 0.32)',
          backgroundColor:
            variant === 'interactive'
              ? 'rgba(13, 148, 136, 0.08)'
              : 'transparent',
          transition:
            'width 220ms cubic-bezier(0.22, 1, 0.36, 1), height 220ms cubic-bezier(0.22, 1, 0.36, 1), margin 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms ease, border-color 180ms ease, background-color 180ms ease',
        }}
        className="fixed left-0 top-0 rounded-full border-[1.25px] will-change-transform"
      />
      {/* Precision Inner Dot */}
      <div
        ref={dotRef}
        style={{
          width: dotSize,
          height: dotSize,
          marginLeft: -dotSize / 2,
          marginTop: -dotSize / 2,
          opacity: hideForText ? 0 : 0.92,
          backgroundColor:
            variant === 'interactive' ? '#0D9488' : '#141413',
          transition:
            'width 160ms ease, height 160ms ease, margin 160ms ease, opacity 150ms ease, background-color 150ms ease',
        }}
        className="fixed left-0 top-0 rounded-full will-change-transform"
      />
    </div>
  )
}
