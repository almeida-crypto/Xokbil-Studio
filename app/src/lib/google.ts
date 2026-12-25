import * as WebBrowser from 'expo-web-browser'
import { finishGoogleSignIn, googleSignInUrl } from '../../../apis/auth'
import { parseAuthCallbackUrl } from '../../../front/src/domain/account'
import { client } from './supabase'

/** Debe estar en Supabase → Authentication → URL Configuration → Redirect URLs. */
export const googleReturnUrl = 'xokbil://google'

/** Termina el acceso con la dirección que devuelve el navegador. Indica si se abrió la sesión. */
export async function finishGoogle(url: string | null | undefined): Promise<boolean> {
  if (!url?.startsWith(googleReturnUrl)) return false
  const { code } = parseAuthCallbackUrl(url.split('#')[0].split('?')[1] ?? '', '')
  if (!code) return false
  await finishGoogleSignIn(client, code)
  return true
}

/** Abre Google en una pestaña del navegador del celular y espera el regreso. */
export async function enterWithGoogle(): Promise<boolean> {
  const result = await WebBrowser.openAuthSessionAsync(await googleSignInUrl(client, googleReturnUrl), googleReturnUrl)
  return result.type === 'success' && finishGoogle(result.url)
}
