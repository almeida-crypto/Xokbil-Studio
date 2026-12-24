// Trabajador de servicio de Xokbil Studio: abre la app sin conexión y acelera las visitas siguientes.
// Solo guarda archivos públicos de la interfaz. Nunca toca Supabase ni guarda datos del negocio o del cliente.
const cacheName = 'xokbil-interfaz-v2'
const maxFiles = 160

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.add('/')).then(() => self.skipWaiting()))
})

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys()
    .then((names) => Promise.all(names.filter((name) => name !== cacheName).map((name) => caches.delete(name))))
    .then(() => self.clients.claim()))
})

async function save(key, response) {
  const cache = await caches.open(cacheName)
  await cache.put(key, response)
  const keys = await cache.keys()
  // Los archivos de versiones viejas salen primero; la página de inicio se conserva.
  const extra = keys.filter((request) => new URL(request.url).pathname !== '/').slice(0, Math.max(0, keys.length - maxFiles))
  await Promise.all(extra.map((request) => cache.delete(request)))
}

self.addEventListener('fetch', (event) => {
  const { request } = event
  const url = new URL(request.url)
  if (request.method !== 'GET' || url.origin !== self.location.origin) return

  // La página siempre se pide primero a la red para recibir la última versión.
  if (request.mode === 'navigate' && url.pathname === '/') {
    event.respondWith(fetch(request).then((response) => {
      if (response.ok && !response.redirected) event.waitUntil(save('/', response.clone()))
      return response
    }).catch(async () => (await caches.match('/')) ?? Response.error()))
    return
  }

  // Los archivos de /assets llevan su versión en el nombre: nunca cambian.
  if (url.pathname.startsWith('/assets/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(caches.match(request).then((saved) => saved ?? fetch(request).then((response) => {
      // Un wifi con página de acceso responde HTML en lugar del archivo: eso no se guarda.
      const isPage = (response.headers.get('content-type') ?? '').includes('text/html')
      if (response.ok && !isPage) event.waitUntil(save(request, response.clone()))
      return response
    })))
  }
})
