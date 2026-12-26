import { googleReturnUrl } from '../lib/google'

/** El regreso de Google lo atiende la sesión; no es una pantalla de la app. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }) {
  return path.startsWith(googleReturnUrl) ? (initial ? '/' : '') : path
}
