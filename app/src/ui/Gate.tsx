import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { useSession } from '../lib/session'
import { AppText, Button, Skeleton } from './kit'
import { space } from './theme'

/** Muestra el contenido con sesión; sin ella explica para qué sirve entrar. `back` es a dónde vuelve después. */
export function Gate({ title, reason, back, children }: { title: string; reason: string; back: string; children: ReactNode }) {
  const userId = useSession()
  if (userId === undefined) return <View style={styles.box}><Skeleton style={{ height: 120 }} /></View>
  if (userId) return children
  return <View style={styles.box}>
    <AppText variant="title">{title}</AppText>
    <AppText muted>{reason}</AppText>
    <Button label="Entrar" onPress={() => router.push({ pathname: '/entrar', params: { volver: back } })} />
    <Button kind="secondary" label="Crear cuenta" onPress={() => router.push({ pathname: '/crear-cuenta', params: { volver: back } })} />
  </View>
}

const styles = StyleSheet.create({ box: { padding: space.l, gap: space.m } })
