import type { AuthCallbackResult } from '../front/src/domain/account'
import { loadSupabaseClient } from './supabaseClient'

/**
 * Se ejecuta antes de montar HashRouter para absorber retornos de correo de Supabase
 * (#access_token=...&type=signup|recovery o ?code=...) y limpiar la URL hacia #/.
 */
export async function completeAuthCallbackFromUrl(): Promise<AuthCallbackResult> {
  if (typeof window === 'undefined') return { kind: 'none' }

  const query = new URLSearchParams(window.location.search)
  const rawHash = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash
  const isRouteHash = rawHash === '' || rawHash.startsWith('/')
  const hashParams = isRouteHash ? new URLSearchParams() : new URLSearchParams(rawHash)

  const code = query.get('code')
  const accessToken = hashParams.get('access_token')
  const refreshToken = hashParams.get('refresh_token')
  const urlType = hashParams.get('type') ?? query.get('type')
  const errorCode = hashParams.get('error_code') ?? hashParams.get('error')
    ?? query.get('error_code') ?? query.get('error')
  const hasCallback = Boolean(
    code || accessToken || errorCode || (!isRouteHash && (urlType === 'signup' || urlType === 'recovery')),
  )

  if (!hasCallback) return { kind: 'none' }

  const cleanUrl = `${window.location.pathname || '/'}#/`
  if (errorCode) {
    window.history.replaceState(null, '', cleanUrl)
    const message = errorCode === 'otp_expired'
      ? 'El enlace venció o ya se utilizó. Solicita un nuevo código.'
      : errorCode === 'access_denied'
        ? 'Se canceló el acceso o el enlace ya no está disponible. Intenta de nuevo.'
        : 'No pudimos completar el acceso. Intenta de nuevo en un momento.'
    return { kind: 'error', errorMessage: message }
  }

  try {
    const client = await loadSupabaseClient()
    let resolvedType = urlType

    if (code) {
      const { data, error } = await client.auth.exchangeCodeForSession(code)
      window.history.replaceState(null, '', cleanUrl)
      if (error) {
        return {
          kind: 'error',
          errorMessage: 'El enlace venció o ya se utilizó. Solicita un nuevo código.',
        }
      }
      const pkceData = data as { redirectType?: string | null } | null
      if (pkceData?.redirectType) resolvedType = pkceData.redirectType
    } else if (accessToken && refreshToken) {
      const { error } = await client.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      })
      if (!error) await client.auth.getSession()
      window.history.replaceState(null, '', cleanUrl)
      if (error) {
        return {
          kind: 'error',
          errorMessage: 'El enlace venció o ya no es válido. Solicita un nuevo código.',
        }
      }
    } else {
      await client.auth.getSession()
      window.history.replaceState(null, '', cleanUrl)
    }

    return { kind: resolvedType === 'recovery' ? 'recovery' : 'signup' }
  } catch {
    window.history.replaceState(null, '', cleanUrl)
    return {
      kind: 'error',
      errorMessage: 'No pudimos verificar el enlace en este momento. Intenta de nuevo.',
    }
  }
}
