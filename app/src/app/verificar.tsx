import { useIsFocused, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { resendSignupCode, verifyEmailOtp } from '../../../apis/auth'
import { isCompleteOtpCode, otpErrorMessage } from '../../../front/src/domain/account'
import { useLeaveAfterSignIn } from '../lib/business'
import { client } from '../lib/supabase'
import { useCooldown } from '../lib/useCooldown'
import { webUrl } from '../lib/web'
import { CodeField, Notice, Page } from '../ui/form'
import { AppText, Button } from '../ui/kit'

/** Confirma el correo con el código de 6 dígitos y deja la sesión abierta. */
export default function VerifyScreen() {
  const { correo = '', volver } = useLocalSearchParams<{ correo: string; volver?: string }>()
  useLeaveAfterSignIn(volver, useIsFocused())
  const [code, setCode] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const cooldown = useCooldown(60)

  async function submit(value = code) {
    if (pending) return
    if (!isCompleteOtpCode(value)) return setError('Escribe los 6 dígitos del código que recibiste por correo.')
    setPending(true)
    setError('')
    setNotice('')
    try {
      const result = await verifyEmailOtp(client, correo, value, 'signup')
      if (!result.ok) setError(otpErrorMessage(result.errorCode))
    } catch {
      setError('No pudimos verificar el código. Revisa tu internet e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  async function resend() {
    setError('')
    const result = await resendSignupCode(client, correo, webUrl).catch(() => ({ ok: false, errorCode: 'conexion' }))
    if (result.errorCode === 'conexion') return setError('No pudimos reenviar el código. Revisa tu internet.')
    if (result.errorCode?.startsWith('over_')) return setError('Espera unos minutos antes de pedir otro código.')
    cooldown.start()
    setNotice('Si el correo puede verificarse, enviamos un código nuevo.')
  }

  return <Page>
    <AppText>Escribe el código de 6 dígitos que enviamos a {correo}. Si no lo ves, revisa la carpeta de correo no deseado.</AppText>
    <CodeField value={code} disabled={pending} onChange={(value) => { setCode(value); setError(''); if (isCompleteOtpCode(value)) void submit(value) }} />
    <Notice text={error} />
    <Notice text={notice} tone="ok" />
    <Button label={pending ? 'Verificando…' : 'Verificar'} busy={pending} onPress={() => void submit()} />
    <Button kind="secondary" label={cooldown.seconds ? `Reenviar código en ${cooldown.seconds} s` : 'Reenviar código'} disabled={cooldown.seconds > 0} onPress={() => void resend()} />
  </Page>
}

