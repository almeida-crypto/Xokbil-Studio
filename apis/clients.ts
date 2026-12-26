import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  ClientProfile, ClientRequest, ParsedClientProfile, RequestSnapshot, ShopRequest,
} from '../front/src/domain/clients'
import type { Draft, OrderCatalog } from '../front/src/domain/orders'
import { garmentPayload, toDraft } from './orders'
import { productPhotoUrl } from './shops'
import { uploadBody, type UploadFile } from './uploads'

const receiptBucket = 'receipts'
type Json = Record<string, unknown>

const text = (value: unknown) => typeof value === 'string' && value ? value : undefined
const amount = (value: unknown) => typeof value === 'number' ? value : undefined

function toSnapshot(client: SupabaseClient, raw: Json): RequestSnapshot {
  const { photoPath, ...rest } = Object.fromEntries(Object.entries(raw).filter(([, value]) => value !== null)) as Json
  return { ...rest as RequestSnapshot, photoUrl: typeof photoPath === 'string' ? productPhotoUrl(client, photoPath) : undefined }
}

// --- Cuenta del cliente ---

export async function loadClientProfile(client: SupabaseClient, signal: AbortSignal): Promise<ClientProfile | null> {
  const { data, error } = await client.from('client_profiles')
    .select('name,phone,usual_size,chest_cm,length_cm,sleeve_cm').abortSignal(signal).maybeSingle()
  if (error) throw error
  const cm = (value: unknown) => value === null || value === undefined ? '' : String(Number(value))
  return data && {
    name: data.name, phone: data.phone, usualSize: data.usual_size ?? '',
    chestCm: cm(data.chest_cm), lengthCm: cm(data.length_cm), sleeveCm: cm(data.sleeve_cm),
  }
}

export async function saveClientProfile(client: SupabaseClient, profile: ParsedClientProfile) {
  const { error } = await client.rpc('save_client_profile', {
    p_name: profile.name, p_phone: profile.phone, p_size: profile.usualSize,
    p_chest: profile.chestCm, p_length: profile.lengthCm, p_sleeve: profile.sleeveCm,
  })
  if (error) throw error
}

export async function loadFavoriteShops(client: SupabaseClient, signal: AbortSignal): Promise<string[]> {
  const { data, error } = await client.rpc('client_favorite_slugs').abortSignal(signal)
  if (error) throw error
  return (data ?? []) as string[]
}

export async function setFavoriteShop(client: SupabaseClient, slug: string, on: boolean) {
  const { error } = await client.rpc('set_client_favorite', { p_slug: slug, p_on: on })
  if (error) throw error
}

// --- Solicitudes del cliente ---

export type NewClientRequest = { name: string; note: string } & (
  | { kind: 'custom'; draft: Draft }
  | { kind: 'reserve'; itemId: string; quantity: number }
  | { kind: 'wholesale'; lines: { itemId: string; quantity: number }[] }
)

/** Guarda la solicitud como borrador o la envía. Repetir con el mismo identificador no la duplica. */
export async function saveClientRequest(
  client: SupabaseClient, slug: string, id: string, request: NewClientRequest, send: boolean,
): Promise<string | undefined> {
  const base = { kind: request.kind, name: request.name, note: request.note }
  const { data, error } = await client.rpc('save_client_request', {
    p_slug: slug, p_request: id, p_send: send,
    p_data: request.kind === 'custom' ? { ...base, garment: garmentPayload(request.draft) }
      : request.kind === 'reserve' ? { ...base, itemId: request.itemId, quantity: request.quantity }
        : { ...base, lines: request.lines },
  })
  if (error) throw error
  return text(data)
}

export async function loadClientRequests(client: SupabaseClient, signal: AbortSignal): Promise<ClientRequest[]> {
  const { data, error } = await client.rpc('client_requests').abortSignal(signal)
  if (error) throw error
  return ((data ?? []) as Json[]).map(({ garment, lines: _lines, snapshot, ...row }) => ({
    ...Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as unknown as ClientRequest,
    draft: garment ? toDraft(garment as Json) : undefined,
    snapshot: toSnapshot(client, (snapshot ?? {}) as Json),
  }))
}

export async function answerClientRequest(client: SupabaseClient, id: string, action: 'accept' | 'cancel' | 'discard', reason?: string) {
  const { error } = await client.rpc('answer_client_request', { p_request: id, p_action: action, p_reason: reason ?? null })
  if (error) throw error
}

export async function uploadClientReceipt(
  client: SupabaseClient, request: Pick<ClientRequest, 'id' | 'receiptFolder'>, file: UploadFile, extension: string,
) {
  const path = `${request.receiptFolder}/${crypto.randomUUID()}.${extension}`
  const upload = await client.storage.from(receiptBucket).upload(path, uploadBody(file), { contentType: file.type })
  if (upload.error) throw upload.error
  const { error } = await client.rpc('attach_client_receipt', { p_request: request.id, p_path: path })
  if (error) throw error
}

export async function rateClientRequest(client: SupabaseClient, id: string, stars: number, note: string) {
  const { error } = await client.rpc('rate_client_request', { p_request: id, p_stars: stars, p_note: note })
  if (error) throw error
}

/** Telas, hilos y bordados que ofrece el taller para diseñar, sin claves ni existencias. */
export async function loadShopMaterials(client: SupabaseClient, slug: string, signal: AbortSignal): Promise<OrderCatalog | null> {
  const { data, error } = await client.rpc('public_shop_materials', { p_slug: slug }).abortSignal(signal)
  if (error) throw error
  if (!data) return null
  const clean = (rows: Json[]) => rows.map((row) => Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)))
  const { fabrics, threads, embroideries } = data as Record<'fabrics' | 'threads' | 'embroideries', Json[]>
  return { fabrics: clean(fabrics), threads: clean(threads), embroideries: clean(embroideries) } as unknown as OrderCatalog
}

/** Elimina la cuenta de quien compra y sus comprobantes. El servidor la rechaza si hay pedidos en curso. */
export async function deleteClientAccount(client: SupabaseClient, requests: readonly Pick<ClientRequest, 'hasReceipt' | 'receiptFolder' | 'status'>[]) {
  const files = client.storage.from(receiptBucket)
  for (const request of requests) {
    if (!request.hasReceipt || !['completed', 'rejected', 'cancelled'].includes(request.status)) continue
    const { data, error } = await files.list(request.receiptFolder)
    if (error) throw error
    if (!data.length) continue
    const removed = await files.remove(data.map(({ name }) => `${request.receiptFolder}/${name}`))
    if (removed.error) throw removed.error
  }
  const { error } = await client.rpc('delete_client_account')
  if (error) throw error
}

// --- Solicitudes que recibe el negocio ---

type ShopRequestRow = {
  id: string; folio: string; kind: ShopRequest['kind']; status: ShopRequest['status']; design_name: string; garment: Json | null
  item_id: string | null; quantity: number; snapshot: Json; client_note: string; contact_name: string; contact_phone: string | null
  unit_cents: number | null; total_cents: number | null; deposit_cents: number | null; ready_on: string | null; shop_note: string
  receipt_path: string | null; closed_reason: string | null; sale_folio: string | null; rating: number | null; rating_note: string
  updated_at: string; order: { folio: string } | null
}

export async function loadShopRequests(client: SupabaseClient, workshop: string, signal: AbortSignal): Promise<ShopRequest[]> {
  const { data, error } = await client.from('shop_requests')
    .select('id,folio,kind,status,design_name,garment,item_id,quantity,snapshot,client_note,contact_name,contact_phone,unit_cents,total_cents,deposit_cents,ready_on,shop_note,receipt_path,closed_reason,sale_folio,rating,rating_note,updated_at,order:orders(folio)')
    .eq('workshop_id', workshop).order('updated_at', { ascending: false }).limit(300).abortSignal(signal)
  if (error) throw error
  return (data as unknown as ShopRequestRow[]).map((row) => ({
    id: row.id, folio: row.folio, kind: row.kind, status: row.status, designName: row.design_name,
    draft: row.garment ? toDraft(row.garment) : undefined, itemId: text(row.item_id), quantity: row.quantity,
    snapshot: toSnapshot(client, row.snapshot), clientNote: row.client_note, contactName: row.contact_name, contactPhone: text(row.contact_phone),
    unitCents: amount(row.unit_cents), totalCents: amount(row.total_cents), depositCents: amount(row.deposit_cents),
    readyOn: text(row.ready_on), shopNote: row.shop_note, receiptPath: text(row.receipt_path), closedReason: text(row.closed_reason),
    orderFolio: row.order?.folio, saleFolio: text(row.sale_folio), rating: amount(row.rating), ratingNote: row.rating_note, updatedAt: row.updated_at,
  }))
}

/** Solicitudes que esperan una acción del negocio: responder, revisar un comprobante o confirmar sin anticipo. */
export async function countOpenShopRequests(client: SupabaseClient, workshop: string, signal: AbortSignal): Promise<number> {
  const { count, error } = await client.from('shop_requests').select('id', { count: 'exact', head: true })
    .eq('workshop_id', workshop).or('status.in.(sent,receipt),and(status.eq.accepted,deposit_cents.eq.0)').abortSignal(signal)
  if (error) throw error
  return count ?? 0
}

export async function quoteShopRequest(
  client: SupabaseClient, workshop: string, id: string,
  quote: { unitCents: number; depositCents: number; readyOn: string; note: string },
) {
  const { error } = await client.rpc('quote_shop_request', {
    p_workshop: workshop, p_request: id, p_unit_cents: quote.unitCents, p_deposit_cents: quote.depositCents,
    p_ready_on: quote.readyOn, p_note: quote.note,
  })
  if (error) throw error
}

export async function rejectShopRequest(client: SupabaseClient, workshop: string, id: string, reason: string) {
  const { error } = await client.rpc('reject_shop_request', { p_workshop: workshop, p_request: id, p_reason: reason })
  if (error) throw error
}

/** Confirma el anticipo. Devuelve el folio del pedido (a medida) o de la solicitud. */
export async function confirmShopRequest(client: SupabaseClient, workshop: string, id: string): Promise<string> {
  const { data, error } = await client.rpc('confirm_shop_request', { p_workshop: workshop, p_request: id })
  if (error) throw error
  return String(data)
}

/** Entrega un apartado o mayoreo y devuelve el folio de la venta. */
export async function deliverShopRequest(
  client: SupabaseClient, workshop: string, id: string, method: string, cashReceivedCents: number | null,
): Promise<string> {
  const { data, error } = await client.rpc('deliver_shop_request', {
    p_workshop: workshop, p_request: id, p_method: method, p_cash_received: cashReceivedCents,
  })
  if (error) throw error
  return String(data)
}

/** Enlace temporal al comprobante: el archivo es privado. */
export async function receiptUrl(client: SupabaseClient, path: string): Promise<string> {
  const { data, error } = await client.storage.from(receiptBucket).createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

