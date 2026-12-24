import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { InstallButton } from '../../ui/AppStatus'
import { ThemeToggle } from '../../ui/ThemeToggle'
import { Greca } from '../../ui/visuals'
import { XokbilLockup } from '../../ui/XokbilEmblem'

/** Marco de las páginas públicas: cualquiera entra sin cuenta. */
export function StorefrontLayout({ title, children }: { title: string; children: ReactNode }) {
  useEffect(() => {
    const previous = document.title
    document.title = `${title} · Xokbil Studio`
    window.scrollTo(0, 0)
    return () => { document.title = previous }
  }, [title])

  return <div className="storefront">
    <a className="skip-link" href="#tienda-contenido" onClick={(event) => {
      event.preventDefault()
      document.getElementById('tienda-contenido')?.focus()
    }}>Saltar al contenido</a>
    <header className="storefront-header">
      <Greca className="landing-greca" />
      <div className="storefront-container storefront-header-inner">
        <Link to="/tiendas" className="storefront-brand" aria-label="Xokbil Studio, tiendas"><XokbilLockup /></Link>
        <nav className="storefront-nav" aria-label="Navegación de tiendas">
          <Link to="/tiendas" className="landing-nav-link">Tiendas</Link>
          <Link to="/mis-guayaberas" className="landing-nav-link">Mis guayaberas</Link>
          <Link to="/" className="landing-nav-link">Mi negocio</Link>
          <ThemeToggle />
        </nav>
      </div>
    </header>
    <main id="tienda-contenido" tabIndex={-1} className="storefront-container storefront-main">{children}</main>
    <footer className="storefront-footer">
      <div className="storefront-container">
        <span className="meta">Hecho para Tekit, Yucatán</span>
        <a className="text-link" href="/privacidad/" target="_blank" rel="noopener noreferrer">Privacidad</a>
        <a className="text-link" href="/terminos/" target="_blank" rel="noopener noreferrer">Términos</a>
        <InstallButton />
      </div>
    </footer>
  </div>
}
