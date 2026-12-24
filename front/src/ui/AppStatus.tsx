import { useSyncExternalStore } from 'react'
import { canInstall, install, subscribeInstall } from '../lib/install'
import { Icon } from './visuals'

/** Aparece solo si el navegador permite instalar la app y aún no está instalada. */
export function InstallButton() {
  const ready = useSyncExternalStore(subscribeInstall, canInstall)
  return ready ? <button type="button" className="button button-secondary" onClick={() => void install()}><Icon name="export" />Instalar app</button> : null
}

function subscribeConnection(listener: () => void) {
  window.addEventListener('online', listener)
  window.addEventListener('offline', listener)
  return () => { window.removeEventListener('online', listener); window.removeEventListener('offline', listener) }
}

export function OfflineNotice() {
  const online = useSyncExternalStore(subscribeConnection, () => navigator.onLine)
  return <div role="status">{!online && <p className="offline-notice">Sin conexión. Conéctate para ver datos nuevos y guardar cambios.</p>}</div>
}
