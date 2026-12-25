import { router } from 'expo-router'
import { useRef, useState, type ComponentRef } from 'react'
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { signInWithEmail } from '../../../apis/auth'
import { isValidEmail, signInErrorInfo } from '../../../front/src/domain/account'
import { client } from '../lib/supabase'
import { AppText, Button } from '../ui/kit'
import { radius, space, useTheme } from '../ui/theme'

export default function SignInScreen() {
  const { colors } = useTheme()
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [shown, setShown] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const field = [styles.input, { color: colors.text, borderColor: colors.borderControl, backgroundColor: colors.surface }]

  async function submit() {
    if (pending) return
    if (!isValidEmail(email.trim()) || !password) return setError('Escribe tu correo electrónico y contraseña.')
    setPending(true)
    setError('')
    try {
      const result = await signInWithEmail(client, email.trim(), password)
      if (result.failed) setError(signInErrorInfo(result.errorCode).message)
      else if (router.canGoBack()) router.back()
      else router.replace('/cuenta')
    } catch {
      setError('No pudimos conectar. Revisa tu internet e intenta de nuevo.')
    } finally {
      setPending(false)
    }
  }

  return <KeyboardAvoidingView behavior="padding" style={styles.fill}>
    <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
      <AppText muted>Usa el mismo correo y contraseña que en la página web.</AppText>
      <View style={styles.group}>
        <AppText variant="strong">Correo electrónico</AppText>
        <TextInput value={email} onChangeText={setEmail} accessibilityLabel="Correo electrónico" keyboardType="email-address" autoCapitalize="none"
          autoCorrect={false} autoComplete="email" textContentType="username" returnKeyType="next" editable={!pending}
          onSubmitEditing={() => passwordInput.current?.focus()} style={field} />
      </View>
      <View style={styles.group}>
        <View style={styles.label}>
          <AppText variant="strong">Contraseña</AppText>
          <Pressable accessibilityRole="button" hitSlop={14} onPress={() => setShown((value) => !value)}>
            <AppText variant="small" color={colors.action} style={{ fontWeight: '600' }}>{shown ? 'Ocultar' : 'Mostrar'}</AppText>
          </Pressable>
        </View>
        <TextInput ref={passwordInput} value={password} onChangeText={setPassword} accessibilityLabel="Contraseña" secureTextEntry={!shown}
          autoCapitalize="none" autoCorrect={false} autoComplete="current-password" returnKeyType="go" editable={!pending}
          onSubmitEditing={() => void submit()} style={field} />
      </View>
      {error !== '' && <View accessibilityRole="alert" accessibilityLiveRegion="assertive" style={[styles.error, { backgroundColor: colors.errorBg }]}>
        <AppText color={colors.error}>{error}</AppText>
      </View>}
      <Button label={pending ? 'Entrando…' : 'Entrar'} busy={pending} onPress={() => void submit()} />
      <AppText variant="small" muted>Para crear una cuenta, entrar con Google o recuperar tu contraseña, usa por ahora la página web.</AppText>
    </ScrollView>
  </KeyboardAvoidingView>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { padding: space.l, gap: space.l },
  group: { gap: space.s },
  label: { flexDirection: 'row', justifyContent: 'space-between' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.l, fontSize: 16 },
  error: { borderRadius: radius.m, padding: space.m },
})
