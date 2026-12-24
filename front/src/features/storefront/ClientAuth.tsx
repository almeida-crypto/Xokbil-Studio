import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import { subscribeAuthState } from '../../../../apis/auth'
import { ForgotPasswordFlow, LoginForm, RecoveryPasswordForm, SignUpFlow } from '../../auth/AuthForms'
import { clearReturnPath, rememberReturnPath } from '../../lib/returnPath'

/** Identificador de la sesión: `undefined` mientras se comprueba y `null` si no hay cuenta abierta. */
export function useClientUser(client: SupabaseClient) {
  const [userId, setUserId] = useState<string | null>()
  useEffect(() => subscribeAuthState(client, setUserId), [client])
  return userId
}

/** Acceso para quien compra, dentro de la tienda. Muestra el contenido cuando hay sesión. */
export function ClientGate({ client, userId, reason, children }: {
  client: SupabaseClient; userId: string | null | undefined; reason: string; children: ReactNode
}) {
  const [view, setView] = useState<'login' | 'signup' | 'forgot'>('login')
  const [verifyEmail, setVerifyEmail] = useState('')
  const [recovery, setRecovery] = useState(false)
  const signedIn = Boolean(userId)

  useEffect(() => {
    if (signedIn || userId === undefined) return
    rememberReturnPath(window.location.hash.slice(1))
    // Al salir sin recargar ya no hace falta volver: Google sí recarga y conserva la ruta.
    return clearReturnPath
  }, [signedIn, userId])

  const goSignIn = useCallback(() => { setVerifyEmail(''); setView('login') }, [])

  if (userId === undefined) return <p role="status">Comprobando tu sesión…</p>
  if (signedIn && !recovery) return children
  if (signedIn) return <RecoveryPasswordForm client={client} onDone={() => setRecovery(false)} />
  return <div className="workflow-card client-gate">
    <p>{reason}</p>
    {view === 'login' && <LoginForm client={client} onGoSignUp={() => setView('signup')} onGoForgot={() => setView('forgot')}
      onNeedEmailVerify={(email) => { setVerifyEmail(email); setView('signup') }} />}
    {view === 'signup' && <SignUpFlow key={verifyEmail || 'form'} client={client} initialVerifyEmail={verifyEmail || undefined} onGoSignIn={goSignIn} />}
    {view === 'forgot' && <ForgotPasswordFlow client={client} onBackSignIn={goSignIn} onSetRecoveryMode={setRecovery} />}
  </div>
}
