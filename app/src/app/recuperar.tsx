import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { completePasswordRecovery, requestPasswordReset, verifyEmailOtp } from '../../../apis/auth'
import {
  isCompleteOtpCode, isValidEmail, NEUTRAL_RECOVERY_MESSAGE, otpErrorMessage, passwordErrorMessage, validateNewPassword,
} from '../../../front/src/domain/account'
import { useLeaveAfterSignIn } from '../lib/business'
import { success } from '../lib/feedback'
import { client } from '../lib/supabase'
import { useCooldown } from '../lib/useCooldown'
import { webUrl } from '../lib/web'
import { CodeField, Field, Notice, Page } from '../ui/form'
import { AppText, Button } from '../ui/kit'

/** Correo, código de 6 dígitos y contraseña nueva. */
export default function RecoverScreen() {
  const { volver } = useLocalSearchParams<{ volver?: string }>()
  const [step, setStep] = useState<'email' | 'code' | 'password' | 'done'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const cooldown = useCooldown()
  // El código abre la sesión, pero no se sale de aquí hasta guardar la contraseña.
  useLeaveAfterSignIn(volver, step === 'done')
  const address = email.trim()

  async function run(action: () => Promise<string | void>) {
    if (pending) return
    setPending(true)
    setError('')
    try {
      setError(await action() ?? '')
    } catch {
      setError('No pudimos conectar. Revisa tu internet e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  const send = () => run(async () => {
    if (!isValidEmail(address)) return 'Escribe un correo electrónico válido.'
    const result = await requestPasswordReset(client, address, webUrl)
    if (result.errorCode?.startsWith('over_')) return 'Hubo demasiados intentos. Espera unos minutos antes de volver a intentarlo.'
    cooldown.start()
    setStep('code')
  })
  const verify = (value: string) => run(async () => {
    if (!isCompleteOtpCode(value)) return 'Escribe los 6 dígitos del código que recibiste por correo.'
    const result = await verifyEmailOtp(client, address, value, 'recovery')
    if (!result.ok) return otpErrorMessage(result.errorCode)
    setStep('password')
  })
  const save = () => run(async () => {
    const issue = validateNewPassword(password, confirm)
    if (issue) return issue.message
    const result = await completePasswordRecovery(client, password)
    if (!result.ok) return passwordErrorMessage(result.errorCode, 'update').message
    success('Contraseña cambiada.')
    setStep('done')
  })

  if (step === 'email') return <Page>
    <AppText>Escribe el correo de tu cuenta. Te enviaremos un código para crear otra contraseña.</AppText>
    <Field label="Correo electrónico" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
      autoComplete="email" editable={!pending} returnKeyType="send" onSubmitEditing={() => void send()} />
    <Notice text={error} />
    <Button label={pending ? 'Enviando…' : 'Enviar código'} busy={pending} onPress={() => void send()} />
  </Page>

  if (step === 'code') return <Page>
    <AppText>{NEUTRAL_RECOVERY_MESSAGE} Revisa también la carpeta de correo no deseado de {address}.</AppText>
    <CodeField value={code} disabled={pending} onChange={(value) => { setCode(value); setError(''); if (isCompleteOtpCode(value)) void verify(value) }} />
    <Notice text={error} />
    <Button label={pending ? 'Verificando…' : 'Continuar'} busy={pending} onPress={() => void verify(code)} />
    <Button kind="secondary" label={cooldown.seconds ? `Reenviar código en ${cooldown.seconds} s` : 'Reenviar código'} disabled={pending || cooldown.seconds > 0} onPress={() => void send()} />
  </Page>

  return <Page>
    <AppText>Código correcto. Ahora crea tu contraseña nueva.</AppText>
    <Field label="Contraseña nueva" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="new-password"
      hint="Al menos 8 caracteres, con letras y números." editable={!pending} />
    <Field label="Repite la contraseña" secure value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoComplete="new-password" editable={!pending} />
    <Notice text={error} />
    <Button label={pending || step === 'done' ? 'Guardando…' : 'Guardar contraseña'} busy={pending || step === 'done'} onPress={() => void save()} />
  </Page>
}
