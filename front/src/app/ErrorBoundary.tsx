import { Component, type ReactNode } from 'react'
import { AccessScreen } from '../auth/WorkshopAccess'

/** Si una pantalla falla al abrir, explica qué hacer en lugar de dejar la página en blanco. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return <AccessScreen title="No pudimos abrir esta pantalla">
      <p role="alert">Puede ser tu conexión o que se haya publicado una versión nueva. Recarga la página para continuar.</p>
      <div className="form-actions">
        <button type="button" className="button" onClick={() => window.location.reload()}>Recargar</button>
        <a className="button button-secondary" href="#/" onClick={() => this.setState({ failed: false })}>Ir al inicio</a>
      </div>
    </AccessScreen>
  }
}
