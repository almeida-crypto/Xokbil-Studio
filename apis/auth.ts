import type { SupabaseClient } from '@supabase/supabase-js'
import type { BusinessKind } from '../front/src/domain/shops'

export const roleLabels = {
  admin: 'Administración',
  counter: 'Mostrador',
  production: 'Producción',
} as const

export type WorkshopRole = keyof typeof roleLabels
export type Membership = { id: string; name: string; role: WorkshopRole; kind: BusinessKind }

export async function signInWithEmail(client: SupabaseClient, email: string, password: string) {
  const { error } = await client.auth.signInWithPassword({ email, password })
  return { errorCode: error?.code, failed: Boolean(error) }
}

export async function signInWithGoogle(client: SupabaseClient) {
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin },
  })
  return { ok: !error, errorCode: error?.code }
}

/** Dirección de Google para abrirla en el navegador del celular; al terminar regresa a `redirectTo`. */
export async function googleSignInUrl(client: SupabaseClient, redirectTo: string): Promise<string> {
  const { data, error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } })
  if (error || !data.url) throw error ?? new Error('No se obtuvo la dirección de Google.')
  return data.url
}

/** Cambia el código de un solo uso que devuelve Google por la sesión. */
export async function finishGoogleSignIn(client: SupabaseClient, code: string) {
  const { error } = await client.auth.exchangeCodeForSession(code)
  if (error) throw error
}

export async function signUpWithEmail(
  client: SupabaseClient,
  { fullName, email, password, redirectTo }: {
    fullName: string
    email: string
    password: string
    redirectTo: string
  },
) {
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: {
      data: { full_name: fullName.trim() },
      emailRedirectTo: redirectTo,
    },
  })
  return {
    hasSession: Boolean(data.session),
    errorCode: error?.code,
    /** Estado HTTP del error: 500 o más indica un fallo del servidor, como el envío del correo por SMTP. */
    errorStatus: error?.status,
    failed: Boolean(error),
  }
}

export async function verifyEmailOtp(
  client: SupabaseClient,
  email: string,
  token: string,
  type: 'signup' | 'recovery',
) {
  const { error } = await client.auth.verifyOtp({ email, token, type })
  return { ok: !error, errorCode: error?.code }
}

export async function resendSignupCode(
  client: SupabaseClient,
  email: string,
  redirectTo: string,
) {
  const { error } = await client.auth.resend({
    type: 'signup',
    email,
    options: { emailRedirectTo: redirectTo },
  })
  return { ok: !error, errorCode: error?.code }
}

export async function requestPasswordReset(
  client: SupabaseClient,
  email: string,
  redirectTo: string,
) {
  const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo })
  return { ok: !error, errorCode: error?.code }
}

export async function completePasswordRecovery(client: SupabaseClient, nextPassword: string) {
  const { error } = await client.auth.updateUser({ password: nextPassword })
  return { ok: !error, errorCode: error?.code }
}

export async function signOutLocal(client: SupabaseClient) {
  const { error } = await client.auth.signOut({ scope: 'local' })
  if (error) throw error
}

export function subscribeAuthState(
  client: SupabaseClient,
  onUserChange: (userId: string | null) => void,
  onRecovery?: () => void,
) {
  const { data: { subscription } } = client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY') onRecovery?.()
    onUserChange(session?.user.id ?? null)
  })
  return () => subscription.unsubscribe()
}

/** La app nativa renueva la sesión solo mientras está abierta; en la web lo hace el navegador. */
export function controlSessionRefresh(client: SupabaseClient) {
  return {
    start: () => { void client.auth.startAutoRefresh() },
    stop: () => { void client.auth.stopAutoRefresh() },
  }
}

export async function loadUserMemberships(
  client: SupabaseClient, userId: string, signal: AbortSignal,
): Promise<Membership[]> {
  const { data, error } = await client.from('workshop_members')
    .select('role, workshop:workshops!inner(id,name,kind)').eq('user_id', userId).abortSignal(signal)
  if (error || !data) throw error ?? new Error('No se pudieron cargar las membresías.')
  const rows = data as unknown as { role: string; workshop: { id: string; name: string; kind: string } }[]
  return rows.flatMap(({ role, workshop }) =>
    Object.hasOwn(roleLabels, role) && workshop ? [{
      id: workshop.id, name: workshop.name, role: role as WorkshopRole, kind: workshop.kind === 'reseller' ? 'reseller' : 'maker',
    }] : [])
}

export async function loadCurrentUserEmail(client: SupabaseClient): Promise<string> {
  const { data } = await client.auth.getUser()
  return data.user?.email ?? 'Sin correo'
}

/** Nombre con el que se creó la cuenta (por correo o Google), sin consultar la red. */
export async function loadAccountName(client: SupabaseClient): Promise<string> {
  const { data } = await client.auth.getSession()
  const name: unknown = data.session?.user.user_metadata?.full_name
  return typeof name === 'string' ? name.trim() : ''
}

export type PasswordUpdateOutcome =
  | { ok: true; othersClosed: boolean }
  | { ok: false; step: 'session' | 'verify' | 'update'; code?: string }

export async function updateCurrentUserPassword(
  client: SupabaseClient, current: string, next: string,
): Promise<PasswordUpdateOutcome> {
  const { data } = await client.auth.getUser()
  const address = data.user?.email
  if (!address) return { ok: false, step: 'session' }
  const verify = await client.auth.signInWithPassword({ email: address, password: current })
  if (verify.error) return { ok: false, step: 'verify', code: verify.error.code }
  const update = await client.auth.updateUser({ password: next })
  if (update.error) return { ok: false, step: 'update', code: update.error.code }
  // Las sesiones abiertas en otros equipos dejan de funcionar; esta sigue activa.
  const others = await client.auth.signOut({ scope: 'others' })
  return { ok: true, othersClosed: !others.error }
}
