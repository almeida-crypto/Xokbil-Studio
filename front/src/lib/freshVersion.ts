// Al publicar una versión nueva, los archivos de la anterior dejan de existir. Si una pestaña que ya estaba abierta
// pide uno, se recarga para traer la versión nueva. Solo una vez por minuto, para no recargar sin fin si el fallo es otro.
const storageKey = 'xokbil-recarga'
const waitMs = 60_000

/** Decide si conviene recargar según la última recarga automática (en milisegundos). */
export function shouldReload(lastReload: number, now: number, online: boolean) {
  return online && !(lastReload > 0 && now - lastReload < waitMs)
}

export function reloadOnNewVersion() {
  window.addEventListener('vite:preloadError', () => {
    try {
      if (!shouldReload(Number(sessionStorage.getItem(storageKey)), Date.now(), navigator.onLine)) return
      sessionStorage.setItem(storageKey, String(Date.now()))
    } catch {
      // Sin almacenamiento no se puede evitar un ciclo: se deja la pantalla de error con su botón.
      return
    }
    window.location.reload()
  })
}
