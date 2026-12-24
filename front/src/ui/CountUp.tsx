import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { animatedValue } from '../domain/presentation'
import { prefersReducedMotion, useInView } from './useInView'

const integer = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 })

/**
 * Número que cuenta hasta su valor cuando aparece en pantalla y vuelve a contar si el valor cambia.
 * Los lectores de pantalla reciben solo el valor final.
 */
export function CountUp({
  value, format = (n) => integer.format(n), duration = 1100, delay = 0,
}: {
  value: number
  format?: (value: number) => string
  duration?: number
  delay?: number
}) {
  const { ref, visible } = useInView<HTMLSpanElement>(0.3)
  const [initial] = useState(() => (prefersReducedMotion() ? value : 0))
  const shown = useRef(initial)
  const digits = useRef<HTMLSpanElement>(null)
  const formatRef = useRef(format)

  // Si cambia el formato (no el número), el texto que ya se ve también se actualiza.
  useLayoutEffect(() => {
    formatRef.current = format
    if (digits.current) digits.current.textContent = format(shown.current)
  })

  useEffect(() => {
    if (!visible) return
    const show = (next: number) => {
      shown.current = next
      const text = formatRef.current(next)
      if (digits.current && digits.current.textContent !== text) digits.current.textContent = text
    }
    if (prefersReducedMotion()) {
      show(value)
      return
    }
    const from = shown.current
    let frame = 0
    const timer = window.setTimeout(() => {
      const start = performance.now()
      const tick = (now: number) => {
        const next = animatedValue(from, value, (now - start) / duration)
        show(next)
        if (next !== value) frame = window.requestAnimationFrame(tick)
      }
      frame = window.requestAnimationFrame(tick)
    }, from === 0 ? delay : 0)
    return () => {
      window.clearTimeout(timer)
      window.cancelAnimationFrame(frame)
    }
  }, [visible, value, duration, delay])

  return <span ref={ref} className="count-up">
    <span className="sr-only">{format(value)}</span>
    <span ref={digits} aria-hidden="true">{format(initial)}</span>
  </span>
}
