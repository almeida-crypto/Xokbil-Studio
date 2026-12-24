import { startTransition, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { INTRO_SESSION_KEY, shouldPlayIntro } from '../domain/emblem'
import { formatAnimatedCount, PRODUCT_METRICS } from '../domain/presentation'
import { ThemeToggle } from '../ui/ThemeToggle'
import { Greca, Icon, StitchLine, type IconName } from '../ui/visuals'
import { StitchedEmblem, XokbilLockup } from '../ui/XokbilEmblem'
import { AppTourMockups } from './AppTourMockups'
import { EmblemShowcase } from './EmblemShowcase'
import { LandingIntro } from './LandingIntro'
import { LiveOrderSheet } from './LiveOrderSheet'
import { PrivacyNoticeDrawer } from './PrivacyNoticeDrawer'

const steps: readonly { number: string; icon: IconName; title: string; detail: string }[] = [
  {
    number: '1',
    icon: 'sew',
    title: 'Cotiza y configura la prenda',
    detail: 'Elige talla, tela, alforzas y bordado por zonas mientras la vista previa cobra forma al instante.',
  },
  {
    number: '2',
    icon: 'board',
    title: 'Produce por etapas con la ficha técnica',
    detail: 'Corte, bordado y armado trabajan sobre el mismo folio con claves de hilo y archivos .DST listos.',
  },
  {
    number: '3',
    icon: 'receipt',
    title: 'Cobra y entrega',
    detail: 'Registra anticipos, abonos o venta en mostrador; la entrega solo se libera al liquidar el saldo.',
  },
]

const features: readonly { icon: IconName; title: string; detail: string }[] = [
  {
    icon: 'sew',
    title: 'Configurador con vista de la guayabera',
    detail: 'Guayabera, guayamisa o filipina con cuello, manga, bolsas y alforzas dibujadas en vivo.',
  },
  {
    icon: 'stitch',
    title: 'Bordado DST por zonas y colores',
    detail: 'Decodifica archivos Tajima, cuenta puntadas y asigna un hilo del taller a cada bloque de color.',
  },
  {
    icon: 'barcode',
    title: 'Punto de venta con lector y cámara',
    detail: 'Cobra prendas terminadas escaneando códigos de barras, divide pagos e imprime tickets de 80 mm.',
  },
  {
    icon: 'box',
    title: 'Inventario de telas, hilos y prendas',
    detail: 'Controla metros, carretes, prendas listas para entrega, alertas de existencia baja y etiquetas.',
  },
  {
    icon: 'calendar',
    title: 'Cotizaciones por WhatsApp',
    detail: 'Calcula precios sugeridos con tu lista de tarifas, guarda vigencias y compártelas en un clic.',
  },
  {
    icon: 'chart',
    title: 'Reportes y corte del día',
    detail: 'Consulta ingresos por método de pago, compras, gastos, cuentas por cobrar y exporta en CSV.',
  },
]

const roleCards: readonly { role: string; icon: IconName; summary: string; items: readonly string[] }[] = [
  {
    role: 'Administración',
    icon: 'settings',
    summary: 'Control integral del taller, precios, compras y equipo.',
    items: [
      'Acceso total a ventas, pedidos, producción, inventario y reportes.',
      'Lista de precios, compras a proveedores, gastos y corte del día.',
      'Invita a Mostrador o Producción con códigos de 7 días y revoca accesos.',
    ],
  },
  {
    role: 'Mostrador',
    icon: 'cart',
    summary: 'Atención ágil en tienda, cotizaciones y cobranza.',
    items: [
      'Punto de venta de prendas terminadas con escáner USB o cámara.',
      'Configurador de pedidos a medida, cotizaciones, anticipos y abonos.',
      'Directorio de clientes y seguimiento de cuentas por cobrar.',
    ],
  },
  {
    role: 'Producción',
    icon: 'board',
    summary: 'Enfoque claro en corte, bordado y confección sin ruido.',
    items: [
      'Tablero por etapas de Pendiente a Entregado con aviso de saldo liquidado.',
      'Fichas técnicas congeladas con orden de bloques de hilo y descarga de .DST.',
      'Consulta de telas, hilos y registro de prendas terminadas, sin ver importes.',
    ],
  },
]

function isReducedMotion(): boolean {
  return typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

type IntroPhase = 'playing' | 'revealing' | 'done'

/** Decide si el intro de marca se muestra; lo marca como visto para el resto de la sesión. */
function initialIntroPhase(): IntroPhase {
  if (typeof window === 'undefined') return 'done'
  let seen = false
  try {
    seen = window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1'
    window.sessionStorage.setItem(INTRO_SESSION_KEY, '1')
  } catch {
    seen = false
  }
  return shouldPlayIntro(seen, isReducedMotion()) ? 'playing' : 'done'
}

function useRevealOnce<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [visible, setVisible] = useState(() => isReducedMotion())

  useEffect(() => {
    if (visible) return
    const node = ref.current
    if (!node || typeof IntersectionObserver !== 'function') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.14 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [visible])

  return { ref, visible }
}

function AnimatedCounter({ value, active }: { value: number; active: boolean }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [initial] = useState(() => (isReducedMotion() ? formatAnimatedCount(value, 1) : '0'))

  useEffect(() => {
    const node = ref.current
    if (!active || !node) return
    if (isReducedMotion()) {
      node.textContent = formatAnimatedCount(value, 1)
      return
    }
    let frame = 0
    const duration = 900
    const start = performance.now()
    function tick(now: number) {
      const progress = Math.min(1, (now - start) / duration)
      if (ref.current) ref.current.textContent = formatAnimatedCount(value, progress)
      if (progress < 1) frame = window.requestAnimationFrame(tick)
    }
    frame = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(frame)
  }, [active, value])

  return <span ref={ref} className="landing-metric-value">{initial}</span>
}

function RevealSection({
  id,
  labelledBy,
  className = '',
  children,
}: {
  id?: string
  labelledBy: string
  className?: string
  children: ReactNode
}) {
  const { ref, visible } = useRevealOnce<HTMLElement>()
  return <section
    id={id}
    ref={ref}
    aria-labelledby={labelledBy}
    className={`landing-reveal ${className}`.trim()}
    data-visible={visible ? 'true' : undefined}
  >
    {children}
  </section>
}

export function PublicLanding({
  onSignIn,
  onSignUp,
}: {
  onSignIn: () => void
  onSignUp: () => void
}) {
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [introPhase, setIntroPhase] = useState<IntroPhase>(initialIntroPhase)
  const [showRest, setShowRest] = useState(false)
  const pageRef = useRef<HTMLDivElement>(null)
  const brandRef = useRef<HTMLDivElement>(null)
  const heroArtRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLSpanElement>(null)

  // Primero se pinta lo que se ve; el resto se arma por partes para no congelar el inicio en celulares.
  useEffect(() => startTransition(() => setShowRest(true)), [])

  // El scroll mueve el hilo de progreso, el emblema del encabezado y el del héroe. Se escribe en cada elemento:
  // una variable en la raíz obligaría a recalcular la página completa en cada cuadro.
  useEffect(() => {
    const motion = !isReducedMotion()
    const mark = brandRef.current?.querySelector<SVGElement>('.xok-emblem')
    let frame = 0
    let max = 0
    function update() {
      frame = 0
      const y = window.scrollY
      setScrolled(y > 12)
      if (!motion) return
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max).toFixed(4) : 0})`
      if (mark) mark.style.transform = `rotate(${(y * 0.15).toFixed(1)}deg)`
      // Fuera de pantalla ya no hace falta moverlo.
      if (heroArtRef.current && y < window.innerHeight * 1.5) {
        heroArtRef.current.style.transform = `translateY(${(y * 0.18).toFixed(1)}px) rotate(${(y * 0.05).toFixed(2)}deg)`
      }
    }
    function onScroll() {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    function measure() {
      max = document.documentElement.scrollHeight - window.innerHeight
      onScroll()
    }
    measure()
    const size = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null
    if (pageRef.current) size?.observe(pageRef.current)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      size?.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', measure)
      window.cancelAnimationFrame(frame)
    }
  }, [])

  useEffect(() => {
    if (!mobileMenuOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen])

  function scrollToSection(sectionId: string) {
    setMobileMenuOpen(false)
    const target = document.getElementById(sectionId)
    if (!target) return
    target.scrollIntoView({ behavior: isReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  return <div ref={pageRef} className="landing-page" data-ready={introPhase === 'playing' ? undefined : 'true'}>
    {introPhase !== 'done' && <LandingIntro
      onReveal={() => setIntroPhase('revealing')}
      onDone={() => setIntroPhase('done')}
    />}
    <a className="skip-link" href="#inicio-contenido" onClick={(event) => {
      event.preventDefault()
      document.getElementById('inicio-contenido')?.focus()
    }}>
      Saltar al contenido
    </a>

    {/* a. Encabezado fijo */}
    <header className="landing-header" data-scrolled={scrolled ? 'true' : undefined}>
      <Greca className="landing-greca" />
      <div className="landing-container landing-header-inner">
        <div className="landing-brand" ref={brandRef}>
          <XokbilLockup />
        </div>

        <nav className="landing-nav-desktop" aria-label="Secciones de la presentación">
          <button type="button" className="landing-nav-link" onClick={() => scrollToSection('sec-como-funciona')}>
            Cómo funciona
          </button>
          <button type="button" className="landing-nav-link" onClick={() => scrollToSection('sec-funciones')}>
            Funciones
          </button>
          <button type="button" className="landing-nav-link" onClick={() => scrollToSection('sec-equipo')}>
            Para tu equipo
          </button>
          <Link className="landing-nav-link" to="/tiendas">Ver tiendas</Link>
        </nav>

        <div className="landing-header-actions">
          <ThemeToggle />
          <button type="button" className="button button-secondary landing-desktop-btn" onClick={onSignIn}>
            Iniciar sesión
          </button>
          <button type="button" className="button landing-desktop-btn" onClick={onSignUp}>
            Crear cuenta
          </button>
          <button
            type="button"
            className="button button-icon button-secondary landing-menu-toggle"
            aria-label={mobileMenuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            <Icon name={mobileMenuOpen ? 'close' : 'menu'} />
          </button>
        </div>
      </div>

      {mobileMenuOpen && <nav id="landing-mobile-menu" className="landing-mobile-menu" aria-label="Menú móvil">
        <div className="landing-container landing-mobile-menu-inner">
          <button type="button" className="landing-mobile-link" onClick={() => scrollToSection('sec-como-funciona')}>
            Cómo funciona
          </button>
          <button type="button" className="landing-mobile-link" onClick={() => scrollToSection('sec-funciones')}>
            Funciones
          </button>
          <button type="button" className="landing-mobile-link" onClick={() => scrollToSection('sec-equipo')}>
            Para tu equipo
          </button>
          <Link className="landing-mobile-link" to="/tiendas">Ver tiendas</Link>
          <div className="landing-mobile-actions">
            <button type="button" className="button" onClick={() => { setMobileMenuOpen(false); onSignUp() }}>
              Crear cuenta
            </button>
            <button type="button" className="button button-secondary" onClick={() => { setMobileMenuOpen(false); onSignIn() }}>
              Iniciar sesión
            </button>
          </div>
        </div>
      </nav>}
      <span ref={progressRef} className="landing-progress" aria-hidden="true" />
    </header>

    <main id="inicio-contenido" tabIndex={-1} className="landing-main">
      {/* b. Héroe en dos columnas */}
      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <Greca className="landing-hero-greca" />
        <div className="landing-hero-emblem" ref={heroArtRef} aria-hidden="true">
          <StitchedEmblem delay={250} ready={introPhase !== 'playing'} />
        </div>
        <StitchLine
          className="landing-hero-stitch"
          viewBox="0 0 1120 80"
          d="M8 58 C 190 12, 390 74, 600 32 S 930 16, 1112 52"
          dash="0.9 0.9"
        />

        <div className="landing-container landing-hero-grid">
          <div className="landing-hero-copy">
            <p className="landing-kicker">PARA TALLERES DE GUAYABERAS · TEKIT, YUCATÁN</p>
            <h1 id="landing-hero-title" className="landing-title">
              <span className="landing-word" style={{ '--w': 0 } as CSSProperties}>Cada</span> <span className="landing-word" style={{ '--w': 1 } as CSSProperties}>guayabera,</span>{' '}
              <span className="landing-nowrap"><em><span className="landing-word" style={{ '--w': 2 } as CSSProperties}>a</span> <span className="landing-word" style={{ '--w': 3 } as CSSProperties}>tiempo</span></em><span className="landing-word" style={{ '--w': 3 } as CSSProperties}>,</span></span>{' '}
              <span className="landing-word" style={{ '--w': 4 } as CSSProperties}>del</span> <span className="landing-word" style={{ '--w': 5 } as CSSProperties}>pedido</span> <span className="landing-word" style={{ '--w': 6 } as CSSProperties}>a</span> <span className="landing-word" style={{ '--w': 7 } as CSSProperties}>la</span> <span className="landing-word" style={{ '--w': 8 } as CSSProperties}>entrega</span>
            </h1>
            <p className="landing-subtitle">
              Configura prendas a medida, controla el bordado DST por zonas, coordina la producción y cobra en
              mostrador desde un solo folio.
            </p>
            <div className="landing-cta-row">
              <button type="button" className="button" onClick={onSignUp}>
                Registrar mi taller
              </button>
              <button type="button" className="button button-secondary" onClick={onSignIn}>
                Ya tengo cuenta
              </button>
            </div>
            <button type="button" className="landing-invite-link" onClick={onSignUp}>
              <Icon name="key" />
              <span>¿Te invitó tu taller? Usa tu código</span>
            </button>
          </div>

          <div className="landing-hero-visual">
            <LiveOrderSheet />
          </div>
        </div>
      </section>

      {showRest && <LandingRest onSignIn={onSignIn} onSignUp={onSignUp} />}
    </main>

    {/* j. Pie */}
    <footer className="landing-footer">
      <div className="landing-container landing-footer-inner">
        <div className="landing-footer-brand">
          <XokbilLockup />
          <p>© Xokbil Studio · Hecho para Tekit, Yucatán</p>
        </div>
        <div className="landing-footer-links">
          <button type="button" className="landing-text-button" onClick={() => setPrivacyOpen(true)}>
            Aviso de privacidad
          </button>
          <a className="landing-footer-link" href="/privacidad/" target="_blank" rel="noopener noreferrer">
            Aviso completo
          </a>
          <a className="landing-footer-link" href="/terminos/" target="_blank" rel="noopener noreferrer">
            Términos de uso
          </a>
          <a
            className="landing-footer-link"
            href="https://github.com/almeida-crypto/Xokbil-Studio"
            target="_blank"
            rel="noopener noreferrer"
          >
            Versión 0.1.0
          </a>
        </div>
      </div>
    </footer>

    <PrivacyNoticeDrawer open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
  </div>
}

/** Todo lo que queda debajo de la primera pantalla. */
function LandingRest({ onSignIn, onSignUp }: { onSignIn: () => void; onSignUp: () => void }) {
  const metricsReveal = useRevealOnce<HTMLElement>()
  return <>
      {/* c. Cifras reales del producto */}
      <section
        ref={metricsReveal.ref}
        className="landing-metrics-section landing-reveal"
        data-visible={metricsReveal.visible ? 'true' : undefined}
        aria-labelledby="landing-metrics-title"
      >
        <div className="landing-container">
          <h2 id="landing-metrics-title" className="sr-only">Capacidades del sistema</h2>
          <dl className="landing-metrics-grid">
            {PRODUCT_METRICS.map((metric, index) => (
              <div
                key={metric.label}
                className="landing-metric-item landing-stagger"
                style={{ transitionDelay: `${index * 60}ms` }}
              >
                <dt className="landing-metric-label">{metric.label}</dt>
                <dd className="landing-metric-dd">
                  <AnimatedCounter value={metric.value} active={metricsReveal.visible} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Emblema que se borda con el scroll */}
      <EmblemShowcase />

      {/* d. Cómo funciona: 3 pasos conectados por línea de puntada */}
      <RevealSection id="sec-como-funciona" labelledBy="landing-steps-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2 id="landing-steps-title" className="landing-heading">
              Cómo funciona en el <em>día a día</em>
            </h2>
            <p className="landing-section-lead">
              Un recorrido claro que mantiene alineados al mostrador y al taller sin perder ningún detalle.
            </p>
          </div>

          <div className="landing-steps-wrap">
            <StitchLine
              className="landing-steps-stitch"
              viewBox="0 0 900 24"
              d="M90 12 H810"
              strokeWidth={1.6}
              dash="1.2 1.2"
            />
            <ol className="landing-steps-grid">
              {steps.map((step, index) => (
                <li
                  key={step.number}
                  className="landing-step-card landing-stagger"
                  style={{ transitionDelay: `${index * 60}ms` }}
                >
                  <div className="landing-step-top">
                    <span className="landing-step-icon" aria-hidden="true"><Icon name={step.icon} /></span>
                    <span className="landing-step-num" aria-hidden="true">{step.number}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.detail}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </RevealSection>

      {/* e. Funciones: 6 tarjetas escalonadas */}
      <RevealSection id="sec-funciones" labelledBy="landing-features-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2 id="landing-features-title" className="landing-heading">
              Todo lo que ocurre en tu <em>taller</em>
            </h2>
            <p className="landing-section-lead">
              Herramientas concretas diseñadas para el oficio de confeccionar y vender guayaberas.
            </p>
          </div>

          <ul className="landing-features-grid">
            {features.map(({ icon, title, detail }, index) => (
              <li
                key={title}
                className="landing-feature-card landing-stagger"
                style={{ transitionDelay: `${index * 60}ms` }}
              >
                <span className="landing-feature-icon" aria-hidden="true"><Icon name={icon} /></span>
                <h3>{title}</h3>
                <p>{detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </RevealSection>

      {/* f. Para tu equipo: 3 tarjetas por rol */}
      <RevealSection id="sec-equipo" labelledBy="landing-roles-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2 id="landing-roles-title" className="landing-heading">
              Pensado para <em>cada rol</em> del equipo
            </h2>
            <p className="landing-section-lead">
              Cada persona entra con su cuenta y ve únicamente lo que necesita, protegido desde la base de datos.
            </p>
          </div>

          <div className="landing-roles-grid">
            {roleCards.map((card, index) => (
              <article
                key={card.role}
                className="landing-role-card landing-stagger"
                style={{ transitionDelay: `${index * 60}ms` }}
              >
                <div className="landing-role-head">
                  <span className="landing-feature-icon" aria-hidden="true"><Icon name={card.icon} /></span>
                  <div>
                    <h3>{card.role}</h3>
                    <p className="landing-role-summary">{card.summary}</p>
                  </div>
                </div>
                <ul className="landing-role-list">
                  {card.items.map((item) => (
                    <li key={item}>
                      <span className="landing-role-check" aria-hidden="true"><Icon name="check" /></span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </RevealSection>

      {/* g. Recorrido de la app */}
      <RevealSection id="sec-recorrido" labelledBy="landing-tour-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-section-head">
            <h2 id="landing-tour-title" className="landing-heading">
              Recorrido por las <em>pantallas</em> clave
            </h2>
            <p className="landing-section-lead">
              Explora cómo se ven pedidos, tablero de taller, ticket de mostrador y reportes con datos de muestra.
            </p>
          </div>
          <AppTourMockups />
        </div>
      </RevealSection>

      {/* h. Hecho para Tekit */}
      <RevealSection labelledBy="landing-tekit-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-tekit-block">
            <Greca className="landing-tekit-greca" />
            <div className="landing-tekit-layout">
              <div className="landing-tekit-inner">
                <p className="landing-kicker landing-tekit-kicker">Tekit, Yucatán · capital de la guayabera</p>
                <h2 id="landing-tekit-title" className="landing-heading">
                  Hecho para <em>Tekit</em> y el oficio de la guayabera
                </h2>
                <p>
                  En Tekit, cada alforza, cuello y tira bordada guarda horas de trabajo familiar. Xokbil Studio se
                  diseñó pensando en esos talleres: cambia las libretas sueltas por folios claros, conserva los
                  detalles de cada prenda y cuida el ritmo entre mostrador, bordado y confección sin perder el trato
                  cercano.
                </p>
                <p className="landing-tekit-name">
                  En maya, <em>xokbil chuuy</em> es el punto de cruz que se borda contando hilos. Así está hecho
                  nuestro emblema: puntada por puntada.
                </p>
              </div>
              <StitchedEmblem className="landing-tekit-emblem" delay={250} />
            </div>
          </div>
        </div>
      </RevealSection>

      {/* i. Llamado final */}
      <RevealSection labelledBy="landing-final-title" className="landing-section">
        <div className="landing-container">
          <div className="landing-cta-final">
            <StitchedEmblem className="landing-cta-emblem" delay={120} />
            <h2 id="landing-final-title" className="landing-heading">
              Organiza tu taller <em>hoy</em>
            </h2>
            <p className="landing-section-lead">
              Registra tu taller en minutos o únete con el código de invitación que te compartió tu equipo.
            </p>
            <div className="landing-cta-row">
              <button type="button" className="button" onClick={onSignUp}>
                Registrar mi taller
              </button>
              <button type="button" className="button button-secondary" onClick={onSignIn}>
                Iniciar sesión
              </button>
            </div>
          </div>
        </div>
      </RevealSection>
  </>
}

export default PublicLanding
