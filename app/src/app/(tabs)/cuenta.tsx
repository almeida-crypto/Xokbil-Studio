import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { loadCurrentUserEmail, signOutLocal } from '../../../../apis/auth'
import { useBusiness } from '../../lib/business'
import { useSession } from '../../lib/session'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { openUrl, webUrl } from '../../lib/web'
import { ThemePicker } from '../../ui/ThemePicker'
import { Emblem } from '../../ui/Emblem'
import { Card, Choices, LinkRow, Notice, Page } from '../../ui/form'
import { AppText, Button, Skeleton } from '../../ui/kit'
import { brand, radius, space, useTheme } from '../../ui/theme'

export default function AccountScreen() {
  const { colors, dark } = useTheme()
  const userId = useSession()
  const { memberships, current, status, choose, reload } = useBusiness()
  const [email, setEmail] = useState('')
  const { pending, error, run } = useAction()

  useEffect(() => {
    setEmail('')
    if (!userId) return
    let active = true
    loadCurrentUserEmail(client).then((value) => { if (active) setEmail(value) }).catch(() => undefined)
    return () => { active = false }
  }, [userId])

  const leave = () => run('salir', () => signOutLocal(client), 'No pudimos cerrar la sesión. Intenta de nuevo.')

  return <Page top>
    <AppText variant="display" accessibilityRole="header">Mi cuenta</AppText>
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Emblem size={72} band={dark ? brand.sand : brand.forest} petal={colors.action} />
      {userId === undefined ? <Skeleton style={{ height: 48, alignSelf: 'stretch' }} />
        : userId ? <>
          <AppText variant="title" style={styles.center}>Sesión iniciada</AppText>
          <AppText muted style={styles.center}>{email || 'Cargando tu correo…'}</AppText>
        </> : <>
          <AppText variant="title" style={styles.center}>Entra con tu cuenta</AppText>
          <AppText muted style={styles.center}>Es la misma de la página web. Ver tiendas no necesita cuenta.</AppText>
          <View style={styles.action}>
            <Button label="Entrar" onPress={() => router.push('/entrar')} />
            <Button kind="secondary" label="Crear cuenta" onPress={() => router.push('/crear-cuenta')} />
          </View>
        </>}
    </View>
    {userId && <>
      {status === 'failed' && <><Notice text="No pudimos revisar si tu cuenta tiene un negocio." /><Button kind="secondary" label="Reintentar" onPress={reload} /></>}
      {memberships.length > 1 && <Card title="Tu negocio">
        <Choices label="Negocio abierto" value={current?.id ?? ''} onChange={choose} options={memberships.map(({ id, name }) => ({ value: id, label: name }))} />
      </Card>}
    </>}
    <Card title="Apariencia"><ThemePicker /></Card>
    {userId && <>
      <Card title={current ? 'Comprar como cliente' : undefined}>
        {current && <LinkRow picture="tienda" label="Ver tiendas" detail="Catálogos publicados de Yucatán" onPress={() => router.navigate('/')} />}
        <LinkRow picture="medidas" label="Mis datos y medidas" detail="Para pedir en cualquier tienda" onPress={() => router.push('/perfil')} />
        <LinkRow picture="prenda" label="Mis guayaberas" detail="Solicitudes y diseños guardados" onPress={() => router.navigate('/compras')} />
      </Card>
    </>}
    <Card>
      <LinkRow icon="receipt" label="Aviso de privacidad" onPress={() => void openUrl(`${webUrl}/privacidad/`)} />
      <LinkRow icon="receipt" label="Términos de uso" onPress={() => void openUrl(`${webUrl}/terminos/`)} />
      {userId && <LinkRow icon="alert" label="Eliminar mi cuenta" onPress={() => router.push('/eliminar-cuenta')} />}
    </Card>
    <Notice text={error} />
    {userId && <Button kind="secondary" label={pending ? 'Cerrando…' : 'Cerrar sesión'} busy={pending !== ''} onPress={() => void leave()} />}
  </Page>
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: radius.l, padding: space.xl, alignItems: 'center', gap: space.m },
  center: { textAlign: 'center' },
  action: { alignSelf: 'stretch', marginTop: space.s, gap: space.s },
})
