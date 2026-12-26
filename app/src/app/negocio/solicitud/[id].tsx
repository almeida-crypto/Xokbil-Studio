import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { confirmShopRequest, deliverShopRequest, quoteShopRequest, receiptUrl, rejectShopRequest } from '../../../../../apis/clients'
import { paymentMethods, type PaymentMethod } from '../../../../../apis/sales'
import { parseRequestQuote, requestTitle, type ShopRequest } from '../../../../../front/src/domain/clients'
import { parseCents } from '../../../../../front/src/domain/orders'
import { todayMerida } from '../../../../../front/src/lib/format'
import { useWorkshop } from '../../../lib/business'
import { confirm, success } from '../../../lib/feedback'
import { openWhatsApp, price } from '../../../lib/shops'
import { client } from '../../../lib/supabase'
import { useAction } from '../../../lib/useAction'
import { openUrl } from '../../../lib/web'
import { Loading, refreshWorkshop, shopRequestLabel, useShopRequests, withWorkshop } from '../../../lib/workshop'
import { Card, Choices, DateField, Field, Notice, Page, plain, Sheet } from '../../../ui/form'
import { AppText, Button, Chip, Message } from '../../../ui/kit'
import { RequestPicture } from '../../../ui/ProductPicture'
import { RequestDetails, RequestTag } from '../../../ui/RequestDetails'
import { radius, space } from '../../../ui/theme'

const pesos = (cents: number | undefined) => cents ? String(cents / 100) : ''

function RequestPanel({ request }: { request: ShopRequest }) {
  const { id: workshop, isMaker } = useWorkshop()
  const { pending, error, setError, run } = useAction()
  const [back, setBack] = useState(false)
  const [quote, setQuote] = useState({
    unitPrice: pesos(request.unitCents ?? request.snapshot.unitCents), deposit: pesos(request.depositCents), readyOn: request.readyOn ?? '', note: request.shopNote,
  })
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')
  const restCents = (request.totalCents ?? 0) - (request.depositCents ?? 0)
  const [method, setMethod] = useState<PaymentMethod>('Efectivo')
  const [received, setReceived] = useState(pesos(restCents))
  const { status, kind, contactPhone, orderFolio, receiptPath } = request
  const busy = pending !== ''
  const act = (name: string, action: () => Promise<string>, fallback: string) => void run(name, async () => {
    const notice = await action()
    refreshWorkshop()
    success(notice)
  }, fallback)

  function sendQuote() {
    const parsed = parseRequestQuote(quote, request.quantity, todayMerida())
    if ('field' in parsed) return setError(parsed.message)
    act('cotizar', async () => {
      await quoteShopRequest(client, workshop, request.id, { ...parsed, note: quote.note })
      return `Cotización de ${request.folio} enviada.`
    }, 'No pudimos enviar la cotización. Intenta de nuevo.')
  }

  function deliver() {
    const cash = parseCents(received)
    if (restCents > 0 && method === 'Efectivo' && (cash === undefined || cash < restCents)) return setError('El efectivo recibido debe cubrir el resto.')
    act('entregar', async () => `Entregada. Se registró la venta ${await deliverShopRequest(client, workshop, request.id, method, method === 'Efectivo' ? cash ?? null : null)}.`,
      'No pudimos registrar la entrega. Intenta de nuevo.')
  }

  const openReceipt = (path: string) => void run('comprobante', async () => openUrl(await receiptUrl(client, path), 'No pudimos abrir el comprobante.'), 'No pudimos abrir el comprobante. Intenta de nuevo.')
  const canReject = ['sent', 'quoted', 'accepted', 'receipt'].includes(status) || (status === 'confirmed' && kind !== 'custom')
  const canConfirm = status === 'receipt' || (status === 'accepted' && !request.depositCents)
  const problem = !rejecting && <Notice text={error} />
  return <Page>
    <View style={styles.picture}><RequestPicture request={request} back={back} /></View>
    {request.draft && <View style={styles.sides}><Chip label="Frente" selected={!back} onPress={() => setBack(false)} /><Chip label="Espalda" selected={back} onPress={() => setBack(true)} /></View>}
    <View style={styles.heading}>
      <AppText variant="display" accessibilityRole="header">{requestTitle(request)}</AppText>
      <AppText muted>{request.folio}</AppText><RequestTag status={status} label={shopRequestLabel(request)} />
    </View>
    <Card title={request.contactName}>
      {request.snapshot.businessName && <AppText muted>Negocio: {request.snapshot.businessName}</AppText>}
      {contactPhone && <Button kind="secondary" icon="share" label={`WhatsApp ${contactPhone}`}
        onPress={() => void openWhatsApp(contactPhone, `Hola, ${request.contactName}. Te escribo por tu solicitud ${request.folio}.`)} />}
    </Card>
    <RequestDetails request={request} />
    {request.closedReason && <AppText>Motivo: {request.closedReason}</AppText>}
    {request.saleFolio && <AppText muted>Venta registrada: {request.saleFolio}</AppText>}
    {request.rating !== undefined && <AppText>Calificación: {request.rating} de 5{request.ratingNote && ` · «${request.ratingNote}»`}</AppText>}
    {orderFolio && isMaker && <Button icon="orders" label={`Ver pedido ${orderFolio}`} onPress={() => router.push({ pathname: '/negocio/pedido/[folio]', params: { folio: orderFolio } })} />}

    {(status === 'sent' || status === 'quoted') && <Card title={status === 'sent' ? 'Confirmar precio y fecha' : 'Cambiar cotización'}>
      <Field label="Precio por pieza (MXN)" value={quote.unitPrice} onChangeText={(unitPrice) => setQuote({ ...quote, unitPrice })} keyboardType="decimal-pad" />
      <Field label="Anticipo (MXN)" value={quote.deposit} onChangeText={(deposit) => setQuote({ ...quote, deposit })} keyboardType="decimal-pad" placeholder="0" hint="Déjalo vacío si no pides anticipo." />
      <DateField label="Fecha de entrega" value={quote.readyOn} min={todayMerida()} onChange={(readyOn) => setQuote({ ...quote, readyOn })} />
      <Field label="Nota para el cliente (opcional)" value={quote.note} onChangeText={(note) => setQuote({ ...quote, note })} multiline maxLength={500} />
      {problem}
      <Button label={pending === 'cotizar' ? 'Enviando…' : status === 'sent' ? 'Enviar cotización' : 'Actualizar cotización'} busy={busy} onPress={sendQuote} />
    </Card>}

    {receiptPath && <Button kind="secondary" icon="eye" label={pending === 'comprobante' ? 'Abriendo…' : 'Ver comprobante'} busy={busy} onPress={() => openReceipt(receiptPath)} />}
    {canConfirm && <Card title={request.depositCents ? 'Revisa el anticipo' : 'Confirmar'}>
      <AppText>{request.depositCents ? `Confirma solo cuando veas ${price(request.depositCents)} en tu cuenta. Una captura no garantiza el pago.` : 'Tu cliente ya aceptó y no hay anticipo.'}</AppText>
      {problem}
      <Button icon="check" label={pending === 'confirmar' ? 'Confirmando…' : request.depositCents ? 'Recibí el anticipo' : 'Confirmar'} busy={busy} onPress={() => act('confirmar', async () => {
        const folio = await confirmShopRequest(client, workshop, request.id)
        return kind === 'custom' ? `Se creó el pedido ${folio}.` : `${folio} confirmada. Falta entregarla.`
      }, 'No pudimos confirmar la solicitud. Intenta de nuevo.')} />
    </Card>}

    {status === 'confirmed' && kind !== 'custom' && <Card title="Entregar y registrar venta">
      <AppText>Resto por cobrar: {price(restCents)}</AppText>
      {restCents > 0 && <Choices label="Forma de pago" options={plain(paymentMethods)} value={method} onChange={setMethod} />}
      {restCents > 0 && method === 'Efectivo' && <Field label="Efectivo recibido (MXN)" value={received} onChangeText={setReceived} keyboardType="decimal-pad" />}
      {problem}
      <Button label={pending === 'entregar' ? 'Registrando…' : 'Entregar'} busy={busy} onPress={() => confirm(`¿Entregar ${request.folio}?`, 'Se registra la venta y se cierra la solicitud.', 'Entregar', deliver)} />
    </Card>}

    {canReject && <Button kind="secondary" label="Rechazar" busy={busy} onPress={() => { setError(''); setRejecting(true) }} />}
    <Sheet open={rejecting} title="Rechazar solicitud" onClose={() => setRejecting(false)}>
      <Field label="Motivo para tu cliente" value={reason} onChangeText={setReason} multiline maxLength={300} autoFocus />
      {(status === 'receipt' || status === 'confirmed') && Boolean(request.depositCents) && <Notice text="Si ya recibiste el anticipo, devuélvelo directamente a tu cliente." />}
      <Notice text={error} />
      <Button label={pending === 'rechazar' ? 'Rechazando…' : 'Rechazar solicitud'} busy={busy} disabled={!reason.trim()} onPress={() => act('rechazar', async () => {
        await rejectShopRequest(client, workshop, request.id, reason.trim())
        return `Rechazaste ${request.folio}.`
      }, 'No pudimos rechazar la solicitud. Intenta de nuevo.')} />
    </Sheet>
  </Page>
}

function RequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { data, failed, retry } = useShopRequests()
  const request = data?.find((item) => item.id === id)
  return <><Stack.Screen options={{ title: 'Solicitud' }} />
    {request ? <RequestPanel key={`${request.id}:${request.status}`} request={request} />
      : data ? <Message title="No encontramos esta solicitud" action={{ label: 'Volver', onPress: () => router.back() }} /> : <Loading failed={failed} retry={retry} />}</>
}
export default withWorkshop(RequestScreen, ['canSell'])

const styles = StyleSheet.create({
  picture: { height: 260, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  heading: { gap: space.xs, alignItems: 'flex-start' },
})
