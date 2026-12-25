import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { signUpWithEmail } from '../../../apis/auth'
import { isValidEmail, validateNewPassword } from '../../../front/src/domain/account'
import { useLeaveAfterSignIn } from '../lib/business'
import { client } from '../lib/supabase'
import { openUrl, webUrl } from '../lib/web'
import { Actions, Field, Notice, Page, Toggle } from '../ui/form'
import { GoogleButton } from '../ui/GoogleButton'
import { AppText, Button } from '../ui/kit'
import { space } from '../ui/theme'

function signUpError(code: string | undefined, status = 0) {
  if (code === 'over_email_send_rate_limit' || code === 'over_request_rate_limit') return 'Hubo demasiados intentos. Espera unos minutos antes de volver a intentarlo.'
  if (code === 'weak_password') return 'Elige una contraseña más segura, de al menos 8 caracteres con letras y números.'
  if (code === 'email_address_invalid') return 'Ese correo no es válido para registrarse. Revísalo o usa otro.'
  if (code === 'unexpected_failure' || status >= 500) return 'No pudimos enviar el correo de verificación. Intenta de nuevo en unos minutos.'
  return 'No pudimos crear tu cuenta. Revisa los datos e intenta de nuevo.'
}

export default function SignUpScreen() {
  const { volver } = useLocalSearchParams<{ volver?: string }>()
  useLeaveAfterSignIn(volver, useIsFocused())
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [accepted, setAccepted] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')

  async function submit() {
    if (pending) return
    const address = email.trim()
    if (name.trim().length < 2) return setError('Escribe tu nombre completo.')
    if (!isValidEmail(address)) return setError('Escribe un correo electrónico válido.')
    const issue = validateNewPassword(password, confirm)
    if (issue) return setError(issue.message)
    if (!accepted) return setError('Acepta el aviso de privacidad para continuar.')
    setPending(true)
    setError('')
    try {
      const result = await signUpWithEmail(client, { fullName: name, email: address, password, redirectTo: webUrl })
      if (result.hasSession) return
      // Nunca se revela si el correo ya tenía cuenta: se sigue igual a la verificación.
      if (result.failed && result.errorCode !== 'user_already_exists') return setError(signUpError(result.errorCode, result.errorStatus))
      router.push({ pathname: '/verificar', params: { correo: address, volver } })
    } catch {
      setError('No pudimos conectar. Revisa tu internet e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  return <Page>
    <GoogleButton disabled={pending} onError={setError} />
    <Field label="Nombre completo" value={name} onChangeText={setName} autoComplete="name" autoCapitalize="words" maxLength={100} editable={!pending} />
    <Field label="Correo electrónico" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" editable={!pending} />
    <Field label="Contraseña" secure value={password} onChangeText={setPassword} autoCapitalize="none" autoComplete="new-password"
      hint="Al menos 8 caracteres, con letras y números." editable={!pending} />
    <Field label="Repite la contraseña" secure value={confirm} onChangeText={setConfirm} autoCapitalize="none" autoComplete="new-password" editable={!pending} />
    <View style={{ gap: space.s }}>
      <Toggle label="Acepto el aviso de privacidad" value={accepted} disabled={pending} onChange={setAccepted} />
      <Actions>
        <Button kind="secondary" label="Leer aviso" onPress={() => void openUrl(`${webUrl}/privacidad/`)} />
        <Button kind="secondary" label="Leer términos" onPress={() => void openUrl(`${webUrl}/terminos/`)} />
      </Actions>
    </View>
    <Notice text={error} />
    <Button label={pending ? 'Creando tu cuenta…' : 'Crear cuenta'} busy={pending} onPress={() => void submit()} />
    <AppText variant="small" muted>Tu cuenta sirve también en la página web.</AppText>
  </Page>
}
