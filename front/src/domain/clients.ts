// Reglas puras del lado del cliente: perfil, diseño a medida, solicitudes, anticipo y calificación.
import { draftEmbroideries, embroideryZones, parseCents, sizes, type Draft, type EmbroideryZone, type OrderCatalog } from './orders.ts'

export type ClientProfile = { name: string; phone: string; usualSize: string; chestCm: string; lengthCm: string; sleeveCm: string }
export const emptyClientProfile: ClientProfile = { name: '', phone: '', usualSize: '', chestCm: '', lengthCm: '', sleeveCm: '' }

export type ParsedClientProfile = {
  name: string; phone: string; usualSize: string | null; chestCm: number | null; lengthCm: number | null; sleeveCm: number | null
}

const measureRanges = {
  chestCm: ['El contorno de pecho', 40, 200], lengthCm: ['El largo', 40, 120], sleeveCm: ['La manga', 10, 100],
} as const

export function parseClientProfile(input: ClientProfile): ParsedClientProfile | { field: keyof ClientProfile; message: string } {
  const name = input.name.trim()
  const phone = input.phone.replace(/\D/g, '')
  if (name.length < 2 || name.length > 100) return { field: 'name', message: 'Escribe tu nombre completo.' }
  if (phone.length !== 10) return { field: 'phone', message: 'El teléfono debe tener 10 dígitos.' }
  if (input.usualSize && !(sizes as readonly string[]).includes(input.usualSize)) return { field: 'usualSize', message: 'Elige una talla válida.' }
  const measures = { chestCm: null, lengthCm: null, sleeveCm: null } as Record<keyof typeof measureRanges, number | null>
  for (const field of ['chestCm', 'lengthCm', 'sleeveCm'] as const) {
    const text = input[field].trim().replace(',', '.')
    if (!text) continue
    const [label, min, max] = measureRanges[field]
    const value = Number(text)
    if (!/^\d+(\.\d)?$/.test(text) || value < min || value > max) {
      return { field, message: `${label} debe estar entre ${min} y ${max} cm, con hasta un decimal.` }
    }
    measures[field] = value
  }
  return { name, phone, usualSize: input.usualSize || null, ...measures }
}

/** Medidas del perfil en una línea, para que el cliente las agregue a su mensaje si quiere. */
export function measuresText(profile: Pick<ClientProfile, 'chestCm' | 'lengthCm' | 'sleeveCm'>): string {
  const parts = [['pecho', profile.chestCm], ['largo', profile.lengthCm], ['manga', profile.sleeveCm]].filter(([, value]) => value)
  return parts.length ? `Mis medidas: ${parts.map(([label, value]) => `${label} ${value} cm`).join(', ')}.` : ''
}

// --- Solicitudes ------------------------------------------------------------------------------

export type RequestKind = 'custom' | 'reserve' | 'wholesale'
export type RequestStatus = 'draft' | 'sent' | 'quoted' | 'accepted' | 'receipt' | 'confirmed' | 'completed' | 'rejected' | 'cancelled'

export const requestKindLabels: Record<RequestKind, string> = { custom: 'Diseño a medida', reserve: 'Apartado', wholesale: 'Mayoreo' }

export const requestStatusLabels: Record<RequestStatus, string> = {
  draft: 'Guardado', sent: 'Por responder', quoted: 'Cotizada', accepted: 'Falta anticipo', receipt: 'Revisar anticipo',
  confirmed: 'Confirmada', completed: 'Entregada', rejected: 'Rechazada', cancelled: 'Cancelada',
}

export type RequestTone = 'info' | 'warning' | 'success' | 'neutral' | 'error'
export function requestTone(status: RequestStatus): RequestTone {
  if (status === 'quoted' || status === 'accepted' || status === 'receipt') return 'warning'
  if (status === 'confirmed' || status === 'completed') return 'success'
  if (status === 'rejected') return 'error'
  return status === 'sent' ? 'info' : 'neutral'
}

export type RequestLine = { itemId?: string; code: string; title?: string; garment: string; size: string; quantity: number; unitCents: number }
export type RequestSnapshot = {
  fabricName?: string; fabricColorHex?: string
  embroideries?: { zone: EmbroideryZone; designName: string; threadName: string; threadColorHex?: string }[]
  code?: string; title?: string; garment?: string; size?: string; collar?: string; sleeve?: string; photoUrl?: string; unitCents?: number
  businessName?: string; lines?: RequestLine[]
}

type RequestBase = {
  id: string
  kind: RequestKind
  folio?: string
  status: RequestStatus
  designName: string
  /** Prenda del diseño a medida, lista para dibujarse o editarse. */
  draft?: Draft
  itemId?: string
  quantity: number
  snapshot: RequestSnapshot
  clientNote: string
  unitCents?: number
  totalCents?: number
  depositCents?: number
  readyOn?: string
  shopNote: string
  closedReason?: string
  rating?: number
  ratingNote: string
  updatedAt: string
}

/** Solicitud vista por quien compra. */
export type ClientRequest = RequestBase & {
  shopSlug: string
  shopName: string
  shopWhatsapp?: string
  /** Etapa del pedido en el taller, si ya se confirmó. */
  stage?: string
  hasReceipt: boolean
  /** Carpeta privada donde se sube el comprobante. */
  receiptFolder: string
  paymentInfo?: string
}

/** Solicitud vista por el negocio. */
export type ShopRequest = RequestBase & {
  folio: string
  contactName: string
  /** Falta si el cliente eliminó su cuenta. */
  contactPhone?: string
  receiptPath?: string
  orderFolio?: string
  saleFolio?: string
}

export function requestTitle(request: Pick<RequestBase, 'kind' | 'designName' | 'snapshot' | 'draft' | 'quantity'>) {
  if (request.designName) return request.designName
  if (request.kind === 'custom') return `${request.draft?.garment ?? 'Guayabera'} a medida`
  if (request.kind === 'wholesale') return `Mayoreo de ${request.quantity} piezas`
  return request.snapshot.title || request.snapshot.garment || 'Prenda del catálogo'
}

export type RequestView = 'pending' | 'active' | 'closed'
/** Bandeja del negocio: lo que le toca a él, lo que espera al cliente o sigue en curso, y lo terminado. */
export function requestView({ status, depositCents }: Pick<RequestBase, 'status' | 'depositCents'>): RequestView {
  if (status === 'completed' || status === 'rejected' || status === 'cancelled') return 'closed'
  // Aceptada sin anticipo: el negocio ya puede confirmarla.
  return status === 'sent' || status === 'receipt' || (status === 'accepted' && !depositCents) ? 'pending' : 'active'
}

/** Qué sigue, en palabras de quien compra. */
export function clientNextStep(request: Pick<ClientRequest, 'status' | 'kind' | 'depositCents' | 'stage' | 'closedReason'>): string {
  switch (request.status) {
    case 'draft': return 'Solo tú lo ves. Envíalo cuando esté listo.'
    case 'sent': return 'La tienda revisará tu solicitud y te confirmará precio y fecha.'
    case 'quoted': return 'Revisa el precio y la fecha. Nada se cobra hasta que aceptes.'
    case 'accepted': return request.depositCents
      ? 'Transfiere el anticipo con los datos de la tienda y sube tu comprobante.'
      : 'La tienda confirmará tu solicitud en breve.'
    case 'receipt': return 'La tienda está revisando tu comprobante.'
    case 'confirmed':
      if (request.kind === 'reserve') return 'Tu prenda está apartada. Pasa por ella a la tienda.'
      if (request.kind === 'wholesale') return 'La tienda está preparando tu pedido.'
      return request.stage === 'ready' ? 'Tu guayabera está lista. Pasa por ella.' : 'Tu guayabera está en el taller.'
    case 'completed': return 'Recibiste tu pedido.'
    case 'rejected': return `La tienda no pudo tomarla${request.closedReason ? `: ${request.closedReason}` : '.'}`
    case 'cancelled': return 'Cancelaste esta solicitud.'
  }
}

export const clientStages = [
  ['pending', 'Pendiente'], ['cutting', 'Corte'], ['embroidery', 'Bordado'], ['assembly', 'Armado'], ['ready', 'Listo'], ['delivered', 'Entregado'],
] as const

/** Cotización que captura el negocio. */
export function parseRequestQuote(
  input: { unitPrice: string; deposit: string; readyOn: string }, quantity: number, today: string,
): { unitCents: number; depositCents: number; readyOn: string } | { field: 'unitPrice' | 'deposit' | 'readyOn'; message: string } {
  const unitCents = parseCents(input.unitPrice)
  if (!unitCents || unitCents > 2_147_483_647) return { field: 'unitPrice', message: 'Ingresa el precio por pieza en MXN.' }
  const depositCents = parseCents(input.deposit.trim() || '0')
  if (depositCents === undefined || depositCents > 2_147_483_647) return { field: 'deposit', message: 'Revisa el anticipo en MXN.' }
  if (depositCents > unitCents * quantity) return { field: 'deposit', message: 'El anticipo no puede superar el total.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.readyOn) || input.readyOn < today) return { field: 'readyOn', message: 'Elige una fecha de hoy en adelante.' }
  return { unitCents, depositCents, readyOn: input.readyOn }
}

export const receiptLimit = 5 * 1024 * 1024
const receiptTypes: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'application/pdf': 'pdf' }
export function checkReceipt(file: { size: number; type: string }): { extension: string } | { message: string } {
  if (file.size <= 0) return { message: 'El archivo está vacío.' }
  if (file.size > receiptLimit) return { message: 'El comprobante pesa más de 5 MB.' }
  const extension = receiptTypes[file.type]
  return extension ? { extension } : { message: 'Sube una foto (PNG, JPG o WebP) o un PDF.' }
}

// --- Diseñador --------------------------------------------------------------------------------

/** Alforzas en palabras sencillas. El taller recibe la medida exacta. */
export const pleatOptions = [
  { value: '0', label: 'Sin alforzas' }, { value: '4', label: 'Pocas' }, { value: '8', label: 'Clásicas' }, { value: '14', label: 'Muchas' },
] as const

/** Un solo bordado y sus hilos, repetido en las zonas elegidas. */
export type SimpleEmbroidery = { designId: string; threadIds: string[]; zones: EmbroideryZone[] }

export function simpleEmbroidery(draft: Draft): SimpleEmbroidery {
  const items = draftEmbroideries(draft)
  return { designId: items[0]?.designId ?? '', threadIds: items[0]?.threadIds ?? [], zones: items.map(({ zone }) => zone) }
}

const mirroredZones: readonly EmbroideryZone[] = ['front-right-strip', 'chest-right']

/** Aplica el bordado a la prenda. Sin bolsas, la zona de bolsas se quita sola. */
export function withEmbroidery(
  draft: Draft, choice: SimpleEmbroidery, catalog: OrderCatalog, repeatFor: (zone: EmbroideryZone, designId: string) => string,
): Draft {
  const design = catalog.embroideries.find(({ id }) => id === choice.designId)
  if (!design) return { ...draft, embroideries: [] }
  const threadIds = Array.from({ length: design.blocks ?? 1 }, (_, index) => choice.threadIds[index] || choice.threadIds[0] || catalog.threads[0]?.id || '')
  const zones = embroideryZones.filter((zone) => choice.zones.includes(zone) && (zone !== 'pockets' || draft.pockets !== 'Sin bolsas'))
  return {
    ...draft,
    embroideries: zones.map((zone) => ({ zone, designId: design.id, threadIds, repeat: repeatFor(zone, design.id), mirror: mirroredZones.includes(zone) })),
  }
}

/** Suma del carrito de mayoreo y lo que falta para llegar al mínimo. */
export function wholesaleSummary(quantities: Record<string, number>, prices: Record<string, number>, minimum: number) {
  const entries = Object.entries(quantities).filter(([, quantity]) => quantity > 0)
  const pieces = entries.reduce((sum, [, quantity]) => sum + quantity, 0)
  return {
    lines: entries.map(([itemId, quantity]) => ({ itemId, quantity })),
    pieces,
    listCents: entries.reduce((sum, [id, quantity]) => sum + quantity * (prices[id] ?? 0), 0),
    missing: Math.max(0, minimum - pieces),
  }
}
