import { router, useIsFocused, useLocalSearchParams } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { TextInput } from 'react-native'
import { resendSignupCode, signInWithEmail } from '../../../apis/auth'
import { isValidEmail, signInErrorInfo } from '../../../front/src/domain/account'
import { useLeaveAfterSignIn } from '../lib/business'
import { client } from '../lib/supabase'
import { webUrl } from '../lib/web'
import { Field, Notice, Page } from '../ui/form'
import { GoogleButton } from '../ui/GoogleButton'
import { Button } from '../ui/kit'
import { useSession } from '../lib/session'

export default function SignInScreen() {
  const { volver } = useLocalSearchParams<{ volver?: string }>()
  const signedIn = Boolean(useSession())
  useLeaveAfterSignIn(volver, useIsFocused())
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [unconfirmed, setUnconfirmed] = useState('')
  const busy = pending || signedIn
  const address = email.trim()

  async function submit() {
    if (busy) return
    if (!isValidEmail(address) || !password) return setError('Escribe tu correo electrónico y contraseña.')
    setPending(true)
    setError('')
    setUnconfirmed('')
    try {
      const result = await signInWithEmail(client, address, password)
      if (result.failed) {
        const info = signInErrorInfo(result.errorCode)
        setError(info.message)
        if (info.unconfirmed) setUnconfirmed(address)
      }
    } catch {
      setError('No pudimos conectar. Revisa tu internet e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  async function verify() {
    setPending(true)
    await resendSignupCode(client, unconfirmed, webUrl).catch(() => undefined)
    setPending(false)
    router.push({ pathname: '/verificar', params: { correo: unconfirmed, volver } })
  }

  return <Page>
    <GoogleButton disabled={busy} onError={setError} />
    <Field label="Correo electrónico" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false}
      autoComplete="email" returnKeyType="next" editable={!busy} onSubmitEditing={() => passwordInput.current?.focus()} />
    <Field label="Contraseña" secure inputRef={passwordInput} value={password} onChangeText={setPassword} autoCapitalize="none" autoCorrect={false}
      autoComplete="current-password" returnKeyType="go" editable={!busy} onSubmitEditing={() => void submit()} />
    <Notice text={error} />
    {unconfirmed !== '' && <Button kind="secondary" label="Reenviar código de verificación" busy={busy} onPress={() => void verify()} />}
    <Button label={busy ? 'Entrando…' : 'Entrar'} busy={busy} onPress={() => void submit()} />
    <Button kind="secondary" label="Crear cuenta" disabled={busy} onPress={() => router.push({ pathname: '/crear-cuenta', params: { volver } })} />
    <Button kind="secondary" label="Olvidé mi contraseña" disabled={busy} onPress={() => router.push({ pathname: '/recuperar', params: { volver } })} />
  </Page>
}
