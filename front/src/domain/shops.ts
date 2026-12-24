// Reglas puras de los tipos de negocio, los productos de catálogo y la tienda pública.
import type { FinishedGarment } from './finishedGarments.ts'
import { collars, garments, parseCents, sizes, sleeves } from './orders.ts'

export type BusinessKind = 'maker' | 'reseller'

export const businessKinds: readonly { value: BusinessKind; label: string; detail: string }[] = [
  { value: 'maker', label: 'Hago y vendo', detail: 'Taller con producción, telas, hilos, bordados y venta directa.' },
  { value: 'reseller', label: 'Compro y revendo', detail: 'Tienda que surte con proveedores y vende a su propio precio.' },
]

export function businessKind(value: unknown): BusinessKind {
  return value === 'reseller' ? 'reseller' : 'maker'
}

/** Secciones que solo tienen sentido para quien fabrica. */
const makerOnlyPaths = ['/pedidos', '/produccion', '/cotizaciones', '/fichas']
const makerOnlyTabs: Record<string, readonly string[]> = {
  '/inventario': ['telas', 'hilos', 'bordados'],
  '/preferencias': ['precios'],
  '/clientes': ['por-cobrar'],
}

/** Indica si un enlace interno, con o sin parámetros, aplica al tipo de negocio. */
export function fitsBusiness(kind: BusinessKind, to: string): boolean {
  if (kind === 'maker') return true
  const [path, query = ''] = to.split('?')
  if (makerOnlyPaths.some((base) => path === base || path.startsWith(`${base}/`))) return false
  const params = new URLSearchParams(query)
  const tab = params.get('tab') ?? params.get('vista')
  return !(tab && makerOnlyTabs[path]?.includes(tab))
}

// --- Productos -------------------------------------------------------------------------------

export const productLimits = { code: 40, title: 80, description: 600, fabricName: 60, note: 120 } as const

export type ProductInput = {
  code: string
  title: string
  description: string
  garment: string
  size: string
  /** Identificador de una tela del inventario, o vacío si se describe a mano. */
  fabricId: string
  fabricName: string
  colorHex: string
  collar: string
  sleeve: string
  designId: string
  embroideryNote: string
  unitPrice: string
  published: boolean
}

export type ParsedProduct = {
  code: string
  title: string
  description: string
  garment: string
  size: string
  fabricId: string | null
  fabricName: string | null
  colorHex: string | null
  collar: string
  sleeve: string
  designId: string | null
  embroideryNote: string
  unitCents: number
  published: boolean
}

export type ProductIssue = { field: keyof ProductInput; message: string }

export function parseProduct(
  input: ProductInput, fabricIds: readonly string[], designIds: readonly string[],
): ParsedProduct | ProductIssue {
  const code = input.code.trim()
  const title = input.title.trim()
  const description = input.description.trim()
  const fabricId = input.fabricId.trim() || null
  const fabricName = fabricId ? null : input.fabricName.trim() || null
  const colorHex = input.colorHex.trim().toUpperCase() || null
  const designId = input.designId.trim() || null
  if (!code || code.length > productLimits.code) return { field: 'code', message: 'Escribe un código de hasta 40 caracteres.' }
  if (title.length > productLimits.title) return { field: 'title', message: 'El nombre admite hasta 80 caracteres.' }
  if (!(garments as readonly string[]).includes(input.garment)) return { field: 'garment', message: 'Elige un tipo de prenda válido.' }
  if (!(sizes as readonly string[]).includes(input.size)) return { field: 'size', message: 'Elige una talla válida.' }
  if (fabricId && !fabricIds.includes(fabricId)) return { field: 'fabricId', message: 'Selecciona una tela del catálogo.' }
  if (!fabricId && !fabricName) return { field: 'fabricName', message: 'Escribe la tela, por ejemplo «Lino blanco».' }
  if (fabricName && fabricName.length > productLimits.fabricName) return { field: 'fabricName', message: 'La tela admite hasta 60 caracteres.' }
  if (colorHex && !/^#[0-9A-F]{6}$/.test(colorHex)) return { field: 'colorHex', message: 'Elige un color válido.' }
  if (!(collars as readonly string[]).includes(input.collar)) return { field: 'collar', message: 'Elige un tipo de cuello válido.' }
  if (!(sleeves as readonly string[]).includes(input.sleeve)) return { field: 'sleeve', message: 'Elige un tipo de manga válido.' }
  if (designId && !designIds.includes(designId)) return { field: 'designId', message: 'Selecciona un bordado del catálogo.' }
  if (description.length > productLimits.description) return { field: 'description', message: 'La descripción admite hasta 600 caracteres.' }
  const unitCents = parseCents(input.unitPrice)
  if (unitCents === undefined || unitCents > 2_147_483_647) {
    return { field: 'unitPrice', message: 'Ingresa un precio en MXN mayor o igual a cero.' }
  }
  if (input.published && unitCents === 0) return { field: 'unitPrice', message: 'Ponle precio a la prenda antes de publicarla.' }
  return {
    code, title, description, garment: input.garment, size: input.size, fabricId, fabricName, colorHex,
    collar: input.collar, sleeve: input.sleeve, designId, embroideryNote: input.embroideryNote.trim(),
    unitCents, published: input.published,
  }
}

/** Ganancia por prenda y margen sobre el precio de venta. `undefined` si aún no hay costo de compra. */
export function productProfit(priceCents: number, costCents: number | undefined) {
  if (costCents === undefined) return undefined
  const cents = priceCents - costCents
  return { cents, percent: priceCents > 0 ? Math.round(cents / priceCents * 100) : 0 }
}

/** Convierte una prenda guardada en los datos que espera el guardado, para cambiar un solo campo. */
export function productFromGarment(item: FinishedGarment): ParsedProduct {
  return {
    code: item.code, title: item.title ?? '', description: item.description, garment: item.garment, size: item.size,
    fabricId: item.fabricId ?? null, fabricName: item.fabricId ? null : item.fabricName,
    colorHex: item.fabricId ? null : item.fabricColorHex ?? null, collar: item.collar, sleeve: item.sleeve,
    designId: item.designId ?? null, embroideryNote: item.embroideryNote, unitCents: item.unitPriceCents, published: item.published,
  }
}

// --- Tienda pública --------------------------------------------------------------------------

export type ShopProfile = {
  published: boolean
  headline: string
  city: string
  address: string
  hours: string
  whatsapp: string
}

export const emptyShopProfile: ShopProfile = { published: false, headline: '', city: '', address: '', hours: '', whatsapp: '' }

export function parseShopProfile(input: ShopProfile): ShopProfile | { field: keyof ShopProfile; message: string } {
  const digits = input.whatsapp.replace(/\D/g, '')
  const profile = {
    published: input.published, headline: input.headline.trim(), city: input.city.trim(),
    address: input.address.trim(), hours: input.hours.trim(), whatsapp: digits,
  }
  if (profile.published && !profile.city) return { field: 'city', message: 'Escribe la ciudad para publicar tu catálogo.' }
  if (input.whatsapp.trim() && digits.length !== 10) return { field: 'whatsapp', message: 'El WhatsApp debe tener 10 dígitos.' }
  if (profile.headline.length > 160) return { field: 'headline', message: 'La frase admite hasta 160 caracteres.' }
  return profile
}

/** Solicitudes que recibe la tienda y datos para el anticipo. */
export type ShopRequestSettings = { acceptsCustom: boolean; acceptsReserve: boolean; wholesaleMin?: number; paymentInfo: string }

export function parseWholesaleMin(text: string): { value: number | null } | { message: string } {
  const clean = text.trim()
  if (!clean) return { value: null }
  const value = Number(clean)
  return /^\d+$/.test(clean) && value >= 2 && value <= 500 ? { value } : { message: 'El mínimo de mayoreo va de 2 a 500 piezas.' }
}

export type PublicShopSummary = {
  slug: string
  name: string
  kind: BusinessKind
  headline: string
  city: string
  productCount: number
  photoUrl?: string
  /** Recibe diseños a medida. */
  acceptsCustom: boolean
  /** Piezas mínimas por mayoreo; falta si no vende por mayoreo. */
  wholesaleMin?: number
  /** Promedio de calificaciones de clientes que ya recibieron su pedido. */
  rating?: number
}

export type PublicProduct = {
  id: string
  code: string
  title?: string
  description: string
  garment: string
  size: string
  fabricName: string
  colorHex?: string
  collar: string
  sleeve: string
  designName?: string
  embroideryNote: string
  unitPriceCents: number
  photoUrl?: string
  available: boolean
}

export type PublicShop = Omit<PublicShopSummary, 'productCount' | 'photoUrl'> & {
  address: string
  hours: string
  whatsapp?: string
  acceptsReserve: boolean
  ratingCount: number
  products: PublicProduct[]
}

export type CatalogModel = {
  key: string
  name: string
  /** Prenda que representa al modelo: la primera con foto, o la primera del grupo. */
  cover: PublicProduct
  sizes: { size: string; productId: string; code: string; available: boolean; unitPriceCents: number }[]
  fromCents: number
  toCents: number
  available: boolean
}

export function productName(product: Pick<PublicProduct, 'title' | 'garment' | 'fabricName'>) {
  return product.title?.trim() || `${product.garment} en ${product.fabricName.toLocaleLowerCase('es-MX')}`
}

/** Junta en un solo modelo las prendas que solo cambian de talla. */
export function groupCatalog(products: readonly PublicProduct[]): CatalogModel[] {
  const models = new Map<string, PublicProduct[]>()
  for (const product of products) {
    const key = [productName(product), product.garment, product.fabricName, product.colorHex ?? '', product.collar, product.sleeve,
      product.designName ?? ''].join('|').toLocaleLowerCase('es-MX')
    models.set(key, [...models.get(key) ?? [], product])
  }
  return [...models].map(([key, items]) => {
    const prices = items.map((item) => item.unitPriceCents)
    return {
      key,
      name: productName(items[0]),
      cover: items.find((item) => item.photoUrl) ?? items[0],
      sizes: items.map((item) => ({
        size: item.size, productId: item.id, code: item.code, available: item.available, unitPriceCents: item.unitPriceCents,
      })).sort((a, b) => Number(a.size) - Number(b.size) || a.code.localeCompare(b.code, 'es-MX')),
      fromCents: Math.min(...prices),
      toCents: Math.max(...prices),
      available: items.some((item) => item.available),
    }
  }).sort((a, b) => Number(b.available) - Number(a.available) || a.name.localeCompare(b.name, 'es-MX'))
}

/** Dirección pública de una tienda. La web usa HashRouter, así que la ruta va después de `#`. */
export function shopUrl(origin: string, slug: string) {
  return `${origin.replace(/\/+$/, '')}/#/tienda/${encodeURIComponent(slug)}`
}

export function shopWhatsAppUrl(whatsapp: string, message: string) {
  return `https://wa.me/52${whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`
}

// --- Foto de producto ------------------------------------------------------------------------

export const productPhotoLimit = 5 * 1024 * 1024
const photoTypes: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }

export function checkProductPhoto(file: { size: number; type: string }): { extension: string } | { message: string } {
  if (file.size <= 0) return { message: 'El archivo está vacío.' }
  if (file.size > productPhotoLimit) return { message: 'La foto pesa más de 5 MB.' }
  const extension = photoTypes[file.type]
  return extension ? { extension } : { message: 'Elige una foto PNG, JPG o WebP.' }
}
