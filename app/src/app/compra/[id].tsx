import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { answerClientRequest, rateClientRequest, uploadClientReceipt } from '../../../../apis/clients'
import { checkReceipt, clientNextStep, clientStages, requestTitle, type ClientRequest } from '../../../../front/src/domain/clients'
import { clientLabel, refreshClientRequests, useClientRequests } from '../../lib/client'
import { confirm, success } from '../../lib/feedback'
import { pickPdf, pickPhoto, readFile, type PickedFile } from '../../lib/files'
import { openWhatsApp, price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { Actions, Card, Field, Notice, Page } from '../../ui/form'
import { Gate } from '../../ui/Gate'
import { Icon } from '../../ui/Icon'
import { AppText, Button, Chip, Message, Skeleton } from '../../ui/kit'
import { RequestPicture } from '../../ui/ProductPicture'
import { RequestDetails, RequestTag } from '../../ui/RequestDetails'
import { radius, space, useTheme } from '../../ui/theme'

function StageTrack({ stage }: { stage: string }) {
  const { colors } = useTheme()
  const current = clientStages.findIndex(([value]) => value === stage)
  return <View accessible accessibilityLabel={`Avance de tu pedido: ${clientStages[current]?.[1] ?? 'sin etapa'}`} style={styles.track}>
    {clientStages.map(([value, name], index) => <View key={value} style={styles.stage}>
      <View style={[styles.stageBar, { backgroundColor: index <= current ? colors.action : colors.border }]} />
      <AppText variant="small" muted={index !== current} style={index === current ? styles.bold : undefined}>{name}</AppText>
    </View>)}
  </View>
}

function Rating({ request, pending, onSend }: { request: ClientRequest; pending: boolean; onSend: (stars: number, note: string) => void }) {
  const { colors } = useTheme()
  const [stars, setStars] = useState(request.rating ?? 0)
  const [note, setNote] = useState(request.ratingNote)
  return <Card title={`¿Cómo te fue con ${request.shopName}?`}>
    <View style={styles.stars} accessibilityRole="radiogroup" accessibilityLabel="Calificación">
      {[1, 2, 3, 4, 5].map((value) => <Pressable key={value} accessibilityRole="radio" accessibilityState={{ checked: stars === value }}
        accessibilityLabel={`${value} ${value === 1 ? 'estrella' : 'estrellas'}`} onPress={() => setStars(value)} style={styles.star}>
        <Icon name="star" size={34} color={value <= stars ? colors.warning : colors.borderControl} filled={value <= stars} />
      </Pressable>)}
    </View>
    <Field label="Comentario para la tienda (opcional)" value={note} onChangeText={setNote} multiline maxLength={300} />
    <Button label={request.rating ? 'Cambiar opinión' : 'Enviar opinión'} disabled={!stars} busy={pending} onPress={() => onSend(stars, note)} />
  </Card>
}

function Purchase({ request }: { request: ClientRequest }) {
  const { pending, error, setError, run } = useAction()
  const [back, setBack] = useState(false)
  const busy = pending !== ''
  const act = (name: string, action: () => Promise<void>, notice: string, fallback: string, leave = false) => void run(name, async () => {
    await action()
    refreshClientRequests()
    success(notice)
    if (leave) router.back()
  }, fallback)

  async function upload(pick: () => Promise<PickedFile | undefined>) {
    setError('')
    let file: PickedFile | undefined
    try { file = await pick() } catch (failure) { return setError(failure instanceof Error ? failure.message : 'No pudimos abrir el archivo.') }
    if (!file) return
    const chosen = file
    const check = checkReceipt(chosen)
    if ('message' in check) return setError(check.message)
    act('comprobante', async () => uploadClientReceipt(client, request, await readFile(chosen), check.extension),
      'Comprobante enviado. La tienda lo revisará.', 'No pudimos subir tu comprobante. Intenta de nuevo.')
  }

  const { shopWhatsapp, status } = request
  return <Page>
    <View style={styles.picture}><RequestPicture request={request} back={back} /></View>
    {request.draft && <View style={styles.sides}><Chip label="Frente" selected={!back} onPress={() => setBack(false)} /><Chip label="Espalda" selected={back} onPress={() => setBack(true)} /></View>}
    <View style={styles.heading}>
      <AppText variant="display" accessibilityRole="header">{requestTitle(request)}</AppText>
      <AppText muted>{[request.folio, request.shopName].filter(Boolean).join(' · ')}</AppText>
      <View style={styles.start}><RequestTag status={status} label={clientLabel(request)} /></View>
      <AppText variant="strong">{clientNextStep(request)}</AppText>
    </View>
    {request.stage && <StageTrack stage={request.stage} />}
    <Notice text={error} />

    {status === 'draft' && <Actions>
      {request.kind === 'custom' && <Button label="Seguir diseñando" onPress={() => router.push({ pathname: '/tienda/[slug]/disenar', params: { slug: request.shopSlug, solicitud: request.id } })} />}
      <Button kind="secondary" label={pending === 'borrar' ? 'Borrando…' : 'Borrar'} busy={busy} onPress={() => confirm('¿Borrar este diseño?', 'No se puede recuperar.', 'Borrar', () =>
        act('borrar', () => answerClientRequest(client, request.id, 'discard'), 'Diseño borrado.', 'No pudimos borrar el diseño. Intenta de nuevo.', true))} />
    </Actions>}

    <RequestDetails request={request} mine />
    {status === 'quoted' && <Button icon="check" label={pending === 'aceptar' ? 'Aceptando…' : 'Aceptar precio y fecha'} busy={busy}
      onPress={() => act('aceptar', () => answerClientRequest(client, request.id, 'accept'), 'Aceptaste la cotización.', 'No pudimos aceptar la cotización. Intenta de nuevo.')} />}

    {(status === 'accepted' || status === 'receipt') && Boolean(request.depositCents) && <Card title={`Anticipo de ${price(request.depositCents ?? 0)}`}>
      <AppText selectable>{request.paymentInfo || 'Pide a la tienda sus datos de pago.'}</AppText>
      <AppText variant="small" muted>Transfiere desde tu banco y pon {request.folio} como concepto. Xokbil Studio no recibe ni guarda tu dinero.</AppText>
      {pending === 'comprobante' ? <Button label="Subiendo…" busy onPress={() => undefined} /> : <Actions>
        <Button icon="camera" label={request.hasReceipt ? 'Cambiar por foto' : 'Subir foto o captura'} busy={busy} onPress={() => void upload(pickPhoto)} />
        <Button kind="secondary" icon="receipt" label={request.hasReceipt ? 'Cambiar por PDF' : 'Subir PDF'} busy={busy} onPress={() => void upload(pickPdf)} />
      </Actions>}
    </Card>}

    {status === 'completed' && <Rating request={request} pending={busy} onSend={(stars, note) =>
      act('calificar', () => rateClientRequest(client, request.id, stars, note), 'Gracias por tu opinión.', 'No pudimos guardar tu opinión. Intenta de nuevo.')} />}
    {shopWhatsapp && request.folio && <Button kind="secondary" icon="share" label="Escribir a la tienda"
      onPress={() => void openWhatsApp(shopWhatsapp, `Hola, escribo por mi solicitud ${request.folio}.`)} />}
    {['sent', 'quoted', 'accepted'].includes(status) && <Button kind="secondary" label={pending === 'cancelar' ? 'Cancelando…' : 'Cancelar solicitud'} busy={busy}
      onPress={() => confirm('¿Cancelar esta solicitud?', 'Ya no se podrá reactivar.', 'Sí, cancelar', () =>
        act('cancelar', () => answerClientRequest(client, request.id, 'cancel'), 'Solicitud cancelada.', 'No pudimos cancelar. Intenta de nuevo.'))} />}
  </Page>
}

function Content({ id }: { id: string }) {
  const { data, failed, retry } = useClientRequests()
  const request = data?.find((item) => item.id === id)
  if (request) return <Purchase key={request.status} request={request} />
  if (data) return <Message title="No encontramos esta solicitud" detail="Puede que la hayas borrado." action={{ label: 'Volver', onPress: () => router.back() }} />
  return failed ? <Message title="Sin conexión" detail="No pudimos cargar tu solicitud." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 280 }} /><Skeleton style={{ height: 120 }} /></Page>
}

export default function PurchaseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <><Stack.Screen options={{ title: '' }} />
    <Gate title="Entra para ver tu pedido" reason="Usa la misma cuenta con la que lo pediste." back={`/compra/${id}`}><Content id={id} /></Gate></>
}

const styles = StyleSheet.create({
  picture: { height: 280, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  heading: { gap: space.s },
  start: { alignItems: 'flex-start' },
  bold: { fontWeight: '700' },
  track: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  stage: { flexGrow: 1, minWidth: 92, gap: space.xs },
  stageBar: { height: 6, borderRadius: 3 },
  stars: { flexDirection: 'row' },
  star: { width: 52, height: 52, alignItems: 'center', justifyContent: 'center' },
})
