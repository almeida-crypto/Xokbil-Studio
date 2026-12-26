import { router, Stack } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { saveClientRequest, type NewClientRequest } from '../../../apis/clients'
import { measuresText } from '../../../front/src/domain/clients'
import { refreshClientRequests, useClientProfile } from '../lib/client'
import { success } from '../lib/feedback'
import { clearOutgoing, outgoing } from '../lib/outbox'
import { client } from '../lib/supabase'
import { useAction } from '../lib/useAction'
import { Card, Field, Notice, Page } from '../ui/form'
import { Gate } from '../ui/Gate'
import { Icon } from '../ui/Icon'
import { AppText, Button, Message, Skeleton } from '../ui/kit'
import { ProfileForm } from '../ui/ProfileForm'
import { space, useTheme } from '../ui/theme'

/** Pasos para enviar: entrar, dejar nombre y teléfono, y confirmar. Nada se cobra aquí. */
function SendForm() {
  const { colors } = useTheme()
  const [request] = useState(outgoing)
  const { data: profile, failed, retry, update } = useClientProfile()
  const [name, setName] = useState(request?.name ?? '')
  const [note, setNote] = useState(request?.note ?? '')
  const [result, setResult] = useState<{ folio?: string }>()
  const { pending, error, run } = useAction()

  if (!request) return <Message title="No hay nada por enviar" detail="Entra a una tienda y elige tu guayabera." action={{ label: 'Ver tiendas', onPress: () => router.dismissTo('/') }} />
  if (result) return <View style={styles.done}>
    <View style={[styles.mark, { backgroundColor: colors.successBg }]}><Icon name="check" color={colors.success} size={40} /></View>
    <AppText variant="title" style={styles.center} accessibilityLiveRegion="assertive">{result.folio ? `Solicitud ${result.folio} enviada` : 'Diseño guardado'}</AppText>
    <AppText muted style={styles.center}>{result.folio
      ? `${request.shopName} te confirmará precio y fecha. Revisa su respuesta en Mis guayaberas.` : 'Lo encuentras en Mis guayaberas, en Guardados, para seguir o enviarlo después.'}</AppText>
    <Button label="Ver mis guayaberas" onPress={() => router.dismissTo('/compras')} />
    <Button kind="secondary" label={`Volver a ${request.shopName}`} onPress={() => router.dismissTo({ pathname: '/tienda/[slug]', params: { slug: request.slug } })} />
  </View>
  if (profile === undefined) return failed
    ? <Message title="Sin conexión" detail="No pudimos cargar tus datos." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 80 }} /><Skeleton style={{ height: 160 }} /></Page>
  if (profile === null) return <Page>
    <AppText>{request.shopName} necesita saber a quién responder.</AppText>
    <ProfileForm initial={null} brief submitLabel="Continuar" onSaved={(value) => update(() => value)} />
  </Page>

  const { content } = request
  const measures = content.kind === 'custom' ? measuresText(profile) : ''
  const submit = (send: boolean) => run(send ? 'enviar' : 'guardar', async () => {
    const folio = await saveClientRequest(client, request.slug, request.id, { ...content, name, note } as NewClientRequest, send)
    refreshClientRequests()
    request.onDone(send)
    clearOutgoing()
    success(send ? 'Solicitud enviada.' : 'Diseño guardado.')
    setResult({ folio })
  }, 'No pudimos guardar tu solicitud. Revisa tu conexión e intenta de nuevo.')

  return <Page footer={<>
    <Button label={pending === 'enviar' ? 'Enviando…' : 'Enviar solicitud'} busy={pending !== ''} onPress={() => void submit(true)} />
    {request.canSave && <Button kind="secondary" label={pending === 'guardar' ? 'Guardando…' : 'Guardar sin enviar'} busy={pending !== ''} onPress={() => void submit(false)} />}
  </>}>
    <Card title={request.shopName}><AppText>{request.summary}</AppText></Card>
    {content.kind === 'custom' && <Field label="Nombre del diseño (opcional)" value={name} onChangeText={setName} maxLength={80} placeholder="Ej. Para la boda" />}
    <Field label="Mensaje para la tienda (opcional)" value={note} onChangeText={setNote} maxLength={500} multiline
      placeholder={content.kind === 'reserve' ? 'Ej. Paso el sábado' : 'Ej. La necesito para el 20 de enero'} />
    {measures !== '' && !note.includes(measures) && <Button kind="secondary" label="Agregar mis medidas" onPress={() => setNote(`${note}${note ? '\n' : ''}${measures}`.slice(0, 500))} />}
    <AppText variant="small" muted>Se envía con tu nombre ({profile.name}) y tu teléfono ({profile.phone}). No pagas nada todavía.</AppText>
    <Notice text={error} />
  </Page>
}

export default function SendScreen() {
  return <>
    <Stack.Screen options={{ title: outgoing()?.title ?? 'Enviar' }} />
    <Gate title="Entra para continuar" reason="La cuenta es gratis. Conservamos lo que ya elegiste." back="/enviar"><SendForm /></Gate>
  </>
}

const styles = StyleSheet.create({
  done: { padding: space.xl, gap: space.l },
  mark: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  center: { textAlign: 'center' },
})
