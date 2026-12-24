// Página de la tienda a la que se vuelve después de entrar con Google, que recarga la app en el inicio.
const key = 'xokbil-volver'

export function rememberReturnPath(path: string) {
  try { sessionStorage.setItem(key, path) } catch { /* Sin almacenamiento, se vuelve al inicio. */ }
}

export function clearReturnPath() {
  try { sessionStorage.removeItem(key) } catch { /* Nada que limpiar. */ }
}

/** Devuelve la página pendiente una sola vez, y solo si es de la parte de clientes. */
export function takeReturnPath(): string | undefined {
  try {
    const path = sessionStorage.getItem(key) ?? ''
    sessionStorage.removeItem(key)
    return /^\/(tienda\/|mis-guayaberas)/.test(path) ? path : undefined
  } catch { return undefined }
}
