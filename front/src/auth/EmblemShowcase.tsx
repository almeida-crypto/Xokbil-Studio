import { useEffect, useRef, useState } from 'react'
import { scrollSectionProgress, showcasePose, showcaseStep } from '../domain/emblem'
import { createEmblemPainter } from '../ui/emblemCanvas'

const steps = [
  {
    part: 'El centro',
    title: 'Todo empieza en un punto',
    detail: 'En el punto de cruz se cuenta el primer hilo. En Xokbil ese punto es el folio: un solo número une cotización, pago, producción y entrega.',
  },
  {
    part: 'Los pétalos',
    title: 'El trabajo se abre por etapas',
    detail: 'Corte, bordado, armado y planchado avanzan cada uno a su ritmo, a cargo de quien los hace, sin perder el hilo del pedido.',
  },
  {
    part: 'El rombo',
    title: 'El taller completo lo cierra',
    detail: 'Administración, Mostrador y Producción rodean cada prenda: cada quien ve lo suyo y la guayabera llega completa a su dueño.',
  },
] as const

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/**
 * Sección fija: mientras se recorre con el scroll, el emblema se borda puntada por puntada
 * (centro, pétalos y rombo) y el texto de cada momento se ilumina.
 */
export function EmblemShowcase() {
  const sectionRef = useRef<HTMLElement>(null)
  const stickyRef = useRef<HTMLDivElement>(null)
  const emblemRef = useRef<HTMLCanvasElement>(null)
  const haloRef = useRef<HTMLSpanElement>(null)
  const [reduced] = useState(prefersReducedMotion)
  const [step, setStep] = useState<0 | 1 | 2>(reduced ? 2 : 0)

  useEffect(() => {
    const section = sectionRef.current
    const sticky = stickyRef.current
    const emblem = emblemRef.current
    const halo = haloRef.current
    if (!section || !sticky || !emblem || !halo) return
    let progress = reduced ? 1 : 0
    const painter = createEmblemPainter(emblem, (cell) => showcasePose(cell, progress))
    if (reduced) return () => painter.destroy()
    let frame = 0
    let painted = -1
    let stickyTop = 0
    let stickyHeight = 0
    function update() {
      frame = 0
      if (!section || !emblem || !halo) return
      const box = section.getBoundingClientRect()
      progress = scrollSectionProgress(box.top - stickyTop, box.height, stickyHeight)
      // Antes y después de la sección el avance no cambia: no hay nada que dibujar.
      if (progress === painted) return
      painted = progress
      emblem.style.transform = `rotate(${((1 - progress) * -60).toFixed(2)}deg) scale(${(0.8 + progress * 0.2).toFixed(3)})`
      halo.style.opacity = (0.35 + progress * 0.65).toFixed(3)
      halo.style.transform = `scale(${(0.55 + progress * 0.55).toFixed(3)})`
      painter.paint()
      setStep(showcaseStep(progress))
    }
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    function measure() {
      if (!sticky) return
      stickyTop = parseFloat(getComputedStyle(sticky).top) || 0
      stickyHeight = sticky.offsetHeight
      schedule()
    }
    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', measure)
      window.cancelAnimationFrame(frame)
      painter.destroy()
    }
  }, [reduced])

  return <section
    ref={sectionRef}
    className="emblem-showcase"
    aria-labelledby="emblem-showcase-title"
    data-static={reduced ? 'true' : undefined}
  >
    <div ref={stickyRef} className="emblem-showcase-sticky">
      <div className="landing-container emblem-showcase-grid">
        <div className="emblem-showcase-art" aria-hidden="true">
          <span ref={haloRef} className="emblem-showcase-halo" />
          <canvas ref={emblemRef} className="xok-emblem" width={1} height={1} />
        </div>

        <div className="emblem-showcase-copy">
          <p className="landing-kicker">Puntada por puntada</p>
          <h2 id="emblem-showcase-title" className="landing-heading emblem-showcase-title">
            Así se borda un <em>pedido</em> en Xokbil
          </h2>
          <ol className="emblem-showcase-steps">
            {steps.map((item, index) => <li
              key={item.part}
              className="emblem-showcase-step"
              data-active={reduced || index === step ? 'true' : undefined}
              data-done={!reduced && index < step ? 'true' : undefined}
            >
              <span className="emblem-showcase-dot" aria-hidden="true">{index + 1}</span>
              <div>
                <p className="emblem-showcase-part">{item.part}</p>
                <h3>{item.title}</h3>
                <div className="emblem-showcase-detail-wrap">
                  <p className="emblem-showcase-detail">{item.detail}</p>
                </div>
              </div>
            </li>)}
          </ol>
        </div>
      </div>
    </div>
  </section>
}
