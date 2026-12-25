import { Linking, ToastAndroid } from 'react-native'
import { loadPublicShop, loadPublicShops } from '../../../apis/shops'
import { shopWhatsAppUrl, type CatalogModel } from '../../../front/src/domain/shops'
import { money } from '../../../front/src/lib/format'
import { client } from './supabase'
import { useRemote } from './useRemote'

export const useShops = () => useRemote('shops', (signal) => loadPublicShops(client, signal))
export const useShop = (slug: string) => useRemote(`shop:${slug}`, (signal) => loadPublicShop(client, slug, signal))

export const price = (cents: number) => money.format(cents / 100)
export function priceRange({ fromCents, toCents }: CatalogModel) {
  return fromCents === toCents ? price(fromCents) : `${price(fromCents)} – ${price(toCents)}`
}

export async function openWhatsApp(phone: string, message: string) {
  try {
    await Linking.openURL(shopWhatsAppUrl(phone, message))
  } catch {
    ToastAndroid.show('No pudimos abrir WhatsApp.', ToastAndroid.LONG)
  }
}
