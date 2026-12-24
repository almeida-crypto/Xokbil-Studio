// Instalación de la app desde el navegador. Chrome, Edge y Android avisan cuando se puede instalar.
type InstallPrompt = Event & { prompt: () => Promise<unknown> }

let available: InstallPrompt | null = null
const listeners = new Set<() => void>()
const change = (next: InstallPrompt | null) => { available = next; listeners.forEach((listener) => listener()) }

export function prepareInstall() {
  window.addEventListener('beforeinstallprompt', (event) => { event.preventDefault(); change(event as InstallPrompt) })
  window.addEventListener('appinstalled', () => change(null))
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // Sin trabajador de servicio la app funciona igual, solo que no abre sin conexión.
    window.addEventListener('load', () => { void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => undefined) })
  }
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
export const canInstall = () => available !== null

export async function install() {
  const prompt = available
  // El navegador solo permite usar cada aviso una vez.
  change(null)
  await prompt?.prompt()
}
