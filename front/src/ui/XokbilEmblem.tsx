import { useEffect } from 'react'
import { EMBLEM_PATHS, EMBLEM_RADIUS, STITCH_TOTAL_MS, stitchPose } from '../domain/emblem'
import { createEmblemPainter } from './emblemCanvas'
import { prefersReducedMotion, useInView } from './useInView'

const SIZE = EMBLEM_RADIUS * 2 + 1
const VIEW_BOX = `${-EMBLEM_RADIUS - 0.5} ${-EMBLEM_RADIUS - 0.5} ${SIZE} ${SIZE}`

/** Emblema de Xokbil en punto de cruz. */
export function XokbilEmblem({ className = '', label }: { className?: string; label?: string }) {
  return <svg
    className={`xok-emblem ${className}`.trim()}
    viewBox={VIEW_BOX}
    role={label ? 'img' : undefined}
    aria-label={label}
    aria-hidden={label ? undefined : true}
    focusable="false"
  >
    <path className="is-band" d={EMBLEM_PATHS.band} />
    <path className="is-petal" d={EMBLEM_PATHS.petal} />
    <path className="is-core" d={EMBLEM_PATHS.core} />
  </svg>
}

/**
 * Emblema decorativo que se borda puntada por puntada (primero el centro, luego la flor y al final el rombo)
 * la primera vez que aparece en pantalla. Con ready=false espera sin dibujarse.
 */
export function StitchedEmblem({ className = '', delay = 0, ready = true }: { className?: string; delay?: number; ready?: boolean }) {
  const { ref, visible } = useInView<HTMLCanvasElement>(0.1)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas || !visible || !ready) return
    const still = prefersReducedMotion()
    let elapsed = still ? STITCH_TOTAL_MS : 0
    const pose = (cell: Parameters<typeof stitchPose>[0]) => stitchPose(cell, elapsed)
    const painter = createEmblemPainter(canvas, pose)
    let frame = 0
    if (!still) {
      let start = 0
      const tick = (now: number) => {
        start ||= now + delay
        elapsed = now - start
        if (elapsed >= 0) painter.paint()
        if (elapsed < STITCH_TOTAL_MS) frame = window.requestAnimationFrame(tick)
      }
      frame = window.requestAnimationFrame(tick)
    }
    return () => {
      window.cancelAnimationFrame(frame)
      painter.destroy()
    }
  }, [ref, visible, ready, delay])

  return <canvas ref={ref} className={`xok-emblem ${className}`.trim()} width={1} height={1} aria-hidden="true" />
}

/** Emblema y nombre en vector: nítido a cualquier tamaño y legible en tema claro u oscuro. */
export function XokbilLockup({ className = '' }: { className?: string }) {
  return <span className={`xok-lockup ${className}`.trim()}>
    <XokbilEmblem />
    <span className="xok-lockup-name">Xokbil Studio</span>
  </span>
}
