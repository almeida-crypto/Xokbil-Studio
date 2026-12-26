import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  ParsedProduct, PublicProduct, PublicShop, PublicShopSummary, ShopProfile, ShopRequestSettings,
} from '../front/src/domain/shops'
import { uploadBody, type UploadFile } from './uploads'

const productBucket = 'products'
type Nullable<T> = { [Key in keyof T]: T[Key] | null }

/** Convierte los `null` de la respuesta en campos ausentes. */
function withoutNulls<T extends object>(row: Nullable<T>): T {
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== null)) as T
}

type Row<T> = Nullable<Omit<T, 'photoUrl'>> & { photoPath: string | null }

function withPhoto<T extends { photoUrl?: string }>(client: SupabaseClient, { photoPath, ...row }: Row<T>): T {
  const item = withoutNulls(row as unknown as Nullable<T>)
  return photoPath ? { ...item, photoUrl: productPhotoUrl(client, photoPath) } : item
}

// --- Perfil de la tienda (equipo del negocio) ---

export async function loadShopProfile(
  client: SupabaseClient, workshop: string, signal: AbortSignal,
): Promise<{ slug: string; profile: ShopProfile | null; requests: ShopRequestSettings }> {
  const [shop, profile] = await Promise.all([
    client.from('workshops').select('slug').eq('id', workshop).abortSignal(signal).single(),
    client.from('shop_profiles').select('published,headline,city,address,hours,whatsapp,accepts_custom,accepts_reserve,wholesale_min,payment_info')
      .eq('workshop_id', workshop).abortSignal(signal).maybeSingle(),
  ])
  if (shop.error) throw shop.error
  if (profile.error) throw profile.error
  const row = profile.data
  return {
    slug: String(shop.data.slug),
    profile: row && {
      published: row.published, headline: row.headline, city: row.city, address: row.address, hours: row.hours, whatsapp: row.whatsapp ?? '',
    },
    requests: {
      acceptsCustom: row?.accepts_custom ?? false, acceptsReserve: row?.accepts_reserve ?? false,
      wholesaleMin: row?.wholesale_min ?? undefined, paymentInfo: row?.payment_info ?? '',
    },
  }
}

export async function saveShopRequestSettings(client: SupabaseClient, workshop: string, settings: ShopRequestSettings) {
  const { error } = await client.rpc('set_workshop_shop_requests', {
    p_workshop: workshop, p_custom: settings.acceptsCustom, p_reserve: settings.acceptsReserve,
    p_wholesale_min: settings.wholesaleMin ?? null, p_payment_info: settings.paymentInfo,
  })
  if (error) throw error
}

export async function saveShopProfile(client: SupabaseClient, workshop: string, profile: ShopProfile) {
  const { error } = await client.rpc('set_workshop_shop_profile', {
    p_workshop: workshop,
    p_published: profile.published,
    p_headline: profile.headline,
    p_city: profile.city,
    p_address: profile.address,
    p_hours: profile.hours,
    p_whatsapp: profile.whatsapp || null,
  })
  if (error) throw error
}

// --- Productos ---

export async function saveProduct(client: SupabaseClient, workshop: string, id: string, product: ParsedProduct) {
  const { error } = await client.rpc('save_workshop_product', { p_workshop: workshop, p_item: id, p_product: product })
  if (error) throw error
}

/** Último costo de compra por prenda. Solo Administración puede leerlo. */
export async function loadProductCosts(
  client: SupabaseClient, workshop: string, signal: AbortSignal,
): Promise<Record<string, number>> {
  const { data, error } = await client.from('finished_garment_costs').select('item_id,cost_cents')
    .eq('workshop_id', workshop).abortSignal(signal)
  if (error) throw error
  return Object.fromEntries((data as { item_id: string; cost_cents: number }[]).map((row) => [row.item_id, row.cost_cents]))
}

/** Sube la foto con nombre nuevo (evita copias viejas en caché), la asigna y borra la anterior. */
export async function uploadProductPhoto(
  client: SupabaseClient, workshop: string, item: string, file: UploadFile, extension: string,
): Promise<string> {
  const path = `${workshop}/${item}/${crypto.randomUUID()}.${extension}`
  const files = client.storage.from(productBucket)
  const upload = await files.upload(path, uploadBody(file), { contentType: file.type, cacheControl: '31536000' })
  if (upload.error) throw upload.error
  const { data: previous, error } = await client.rpc('set_workshop_product_photo', {
    p_workshop: workshop, p_item: item, p_path: path,
  })
  if (error) {
    await files.remove([path])
    throw error
  }
  if (typeof previous === 'string' && previous) await files.remove([previous])
  return path
}

export async function removeProductPhoto(client: SupabaseClient, workshop: string, item: string) {
  const { data: previous, error } = await client.rpc('set_workshop_product_photo', {
    p_workshop: workshop, p_item: item, p_path: null,
  })
  if (error) throw error
  if (typeof previous === 'string' && previous) await client.storage.from(productBucket).remove([previous])
}

export function productPhotoUrl(client: SupabaseClient, path: string) {
  return client.storage.from(productBucket).getPublicUrl(path).data.publicUrl
}

// --- Lectura pública, sin cuenta ---

export async function loadPublicShops(client: SupabaseClient, signal: AbortSignal): Promise<PublicShopSummary[]> {
  const { data, error } = await client.rpc('public_shops').abortSignal(signal)
  if (error) throw error
  return ((data ?? []) as Row<PublicShopSummary>[]).map((row) => withPhoto<PublicShopSummary>(client, row))
}

export async function loadPublicShop(
  client: SupabaseClient, slug: string, signal: AbortSignal,
): Promise<PublicShop | null> {
  const { data, error } = await client.rpc('public_shop', { p_slug: slug }).abortSignal(signal)
  if (error) throw error
  if (!data) return null
  const { products, ...shop } = data as Nullable<Omit<PublicShop, 'products'>> & { products: Row<PublicProduct>[] }
  return {
    ...withoutNulls<Omit<PublicShop, 'products'>>(shop as Nullable<Omit<PublicShop, 'products'>>),
    products: products.map((row) => withPhoto<PublicProduct>(client, row)),
  }
}
