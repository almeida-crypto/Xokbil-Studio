import { Linking } from 'react-native'
import { shopUrl } from '../../../front/src/domain/shops'
import { toast } from './feedback'

/** Sitio publicado: ahí viven los avisos legales y los enlaces que comparten las tiendas. */
export const webUrl = 'https://xokbil-studio.vercel.app'
export const publicShopUrl = (slug: string) => shopUrl(webUrl, slug)

export async function openUrl(url: string, failure = 'No pudimos abrir el enlace.') {
  try { await Linking.openURL(url) } catch { toast(failure) }
}
