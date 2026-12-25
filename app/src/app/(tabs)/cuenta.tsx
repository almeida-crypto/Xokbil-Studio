import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadCurrentUserEmail, signOutLocal } from '../../../../apis/auth'
import { useSession } from '../../lib/session'
import { client } from '../../lib/supabase'
import { Emblem } from '../../ui/Emblem'
import { AppText, Button, Skeleton } from '../../ui/kit'
import { brand, radius, space, useTheme } from '../../ui/theme'

export default function AccountScreen() {
  const { colors, dark } = useTheme()
  const insets = useSafeAreaInsets()
  const userId = useSession()
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setEmail('')
    if (!userId) return
    let active = true
    loadCurrentUserEmail(client).then((value) => { if (active) setEmail(value) }).catch(() => undefined)
    return () => { active = false }
  }, [userId])

  async function leave() {
    setPending(true)
    setFailed(false)
    try { await signOutLocal(client) } catch { setFailed(true) } finally { setPending(false) }
  }

  return <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + space.xl }]}>
    <AppText variant="display" accessibilityRole="header">Mi cuenta</AppText>
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Emblem size={72} band={dark ? brand.sand : brand.forest} petal={colors.action} />
      {userId === undefined ? <Skeleton style={{ height: 48, alignSelf: 'stretch' }} />
        : userId ? <>
          <AppText variant="title" style={styles.center}>Sesión iniciada</AppText>
          <AppText muted style={styles.center}>{email || 'Cargando tu correo…'}</AppText>
          {failed && <AppText color={colors.error} style={styles.center}>No pudimos cerrar la sesión. Intenta de nuevo.</AppText>}
          <View style={styles.action}><Button kind="secondary" label={pending ? 'Cerrando…' : 'Cerrar sesión'} busy={pending} onPress={() => void leave()} /></View>
        </> : <>
          <AppText variant="title" style={styles.center}>Entra con tu cuenta</AppText>
          <AppText muted style={styles.center}>Usa el mismo correo y contraseña que en la página web. Ver tiendas no necesita cuenta.</AppText>
          <View style={styles.action}><Button label="Entrar" onPress={() => router.push('/entrar')} /></View>
        </>}
    </View>
  </ScrollView>
}

const styles = StyleSheet.create({
  page: { padding: space.l, gap: space.l },
  card: { borderWidth: 1, borderRadius: radius.l, padding: space.xl, alignItems: 'center', gap: space.m },
  center: { textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: space.s },
})
