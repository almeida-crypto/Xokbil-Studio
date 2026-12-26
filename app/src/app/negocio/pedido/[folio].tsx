import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { saveOrderPayment } from '../../../../../apis/orders'
import { embroideryZoneLabels, parseCents, stages, type Order } from '../../../../../front/src/domain/orders'
import { orderTicketText } from '../../../../../front/src/domain/tickets'
import { useWorkshop } from '../../../lib/business'
import { shortDay } from '../../../lib/dates'
import { success } from '../../../lib/feedback'
import { advance, advanceLabel, askToAdvance, deliveryBlocked } from '../../../lib/production'
import { price } from '../../../lib/shops'
import { client } from '../../../lib/supabase'
import { useAction } from '../../../lib/useAction'
import { Loading, refreshWorkshop, sheetDrawing, useMaterials, useOrders, useSettings, withWorkshop } from '../../../lib/workshop'
import { newId } from '../../../lib/webCrypto'
import { Avatar, StageTag } from '../../../ui/business'
import { Card, Facts, Field, Notice, Page, Sheet } from '../../../ui/form'
import { AppText, Button, Chip, Message, Touchable } from '../../../ui/kit'
import { DoneMark, Progress } from '../../../ui/motion'
import { Picture } from '../../../ui/Picture'
import { stagePictures } from '../../../ui/pictures'
import { DraftPicture } from '../../../ui/ProductPicture'
import { SendTicket } from '../../../ui/SendTicket'
import { radius, space, useTheme } from '../../../ui/theme'

/** Camino del pedido: lo hecho, la etapa actual y lo que falta. */
function StagePath({ stage }: { stage: Order['stage'] }) {
  const { colors } = useTheme()
  const current = stages.indexOf(stage)
  return <View accessible accessibilityLabel={`Etapa ${current + 1} de ${stages.length}: ${stage}`} style={styles.path}>
    {stages.map((item, index) => <View key={item} style={styles.pathStep}>
      {index > 0 && <View style={[styles.pathLine, { backgroundColor: index <= current ? colors.action : colors.border }]} />}
      <View style={[styles.pathDot, { backgroundColor: index <= current ? colors.rowSelected : colors.surfaceMuted, borderColor: index === current ? colors.action : index < current ? colors.rowSelected : colors.border }]}>
        <View style={{ opacity: index > current ? 0.4 : 1 }}><Picture name={stagePictures[item]} size={26} /></View>
      </View>
    </View>)}
  </View>
}

function AddPayment({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const { id: workshop, name } = useWorkshop()
  const { data: settings } = useSettings()
  const [paid, setPaid] = useState<Order>()
  // Reintentar el mismo abono no lo registra dos veces.
  const [request, setRequest] = useState(newId)
  const [amount, setAmount] = useState('')
  const { pending, error, setError, run } = useAction()

  function save() {
    const cents = parseCents(amount)
    if (!cents) return setError('Ingresa un abono mayor que cero.')
    if (cents > Math.round(order.balance * 100)) return setError('El abono supera el saldo.')
    void run('abono', async () => {
      await saveOrderPayment(client, workshop, order.id, request, cents)
      setRequest(newId())
      setAmount('')
      refreshWorkshop()
      success(`Abono de ${price(cents)} registrado.`)
      // El ticket se arma con lo que se acaba de cobrar, sin esperar a que la lista se actualice.
      setPaid({
        ...order, balance: (Math.round(order.balance * 100) - cents) / 100,
        sale: order.sale && { ...order.sale, payments: [...order.sale.payments, { cents, at: new Date().toISOString(), kind: 'Abono' }] },
      })
    }, 'No pudimos registrar el abono. Intenta de nuevo.')
  }

  const close = () => { onClose(); setPaid(undefined) }
  if (paid) return <Sheet open={open} title={paid.balance > 0 ? 'Abono registrado' : 'Pedido liquidado'} onClose={close}>
    <DoneMark />
    <AppText style={styles.center}>{paid.balance > 0 ? `A ${order.customer} le falta pagar ${price(Math.round(paid.balance * 100))}.` : `${order.customer} terminó de pagar su pedido.`}</AppText>
    <SendTicket phone={order.customerPhone} text={orderTicketText(name, paid, settings?.ticketFooter)} />
    <Button kind="secondary" label="Listo" onPress={close} />
  </Sheet>
  return <Sheet open={open} title="Registrar abono" onClose={onClose}>
    <AppText>Saldo de {order.customer}: {price(Math.round(order.balance * 100))}</AppText>
    <Field label="Importe (MXN)" value={amount} onChangeText={(text) => { setAmount(text); setError(''); setRequest(newId()) }} keyboardType="decimal-pad" autoFocus />
    <Button kind="secondary" label="Liquidar todo" onPress={() => { setAmount(order.balance.toFixed(2)); setRequest(newId()) }} />
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : 'Guardar abono'} busy={pending !== ''} onPress={save} />
  </Sheet>
}

function OrderDetail({ order }: { order: Order }) {
  const { colors } = useTheme()
  const { id: workshop, name, canSell, canProduce } = useWorkshop()
  const { data: settings } = useSettings()
  const [sending, setSending] = useState(false)
  const { pending, error, run } = useAction()
  const [back, setBack] = useState(false)
  const [paying, setPaying] = useState(false)
  const { sheet, sale } = order
  const draft = sheet?.draft ?? sale?.draft
  const { data: materials } = useMaterials()
  const drawing = useMemo(() => sheet && sheetDrawing(sheet, materials), [sheet, materials])
  const next = advanceLabel(order)
  return <Page>
    {draft && <><View style={styles.picture}><DraftPicture draft={drawing?.draft ?? draft} snapshot={drawing?.snapshot} back={back} /></View>
      <View style={styles.sides}><Chip label="Frente" selected={!back} onPress={() => setBack(false)} /><Chip label="Espalda" selected={back} onPress={() => setBack(true)} /></View></>}
    <View style={styles.heading}>
      <AppText variant="display" accessibilityRole="header">{order.id}</AppText>
      {canSell && (order.customerId ? <Touchable accessibilityRole="button" accessibilityLabel={`Ver a ${order.customer}`}
        onPress={() => router.push({ pathname: '/negocio/cliente/[id]', params: { id: order.customerId ?? '' } })} style={styles.person}>
        <Avatar name={order.customer} size={40} /><AppText variant="strong" color={colors.action}>{order.customer}</AppText>
      </Touchable> : <AppText variant="strong">{order.customer}</AppText>)}
      <StageTag stage={order.stage} />
    </View>
    <StagePath stage={order.stage} />
    <Notice text={error} />
    {canProduce && next && (deliveryBlocked(order) ? <Notice tone="info" text="Liquida el saldo antes de entregar." />
      : <Button icon="check" label={pending === 'etapa' ? 'Guardando…' : next} busy={pending !== ''}
        onPress={() => askToAdvance(order, () => void run('etapa', () => advance(workshop, order), 'No pudimos cambiar la etapa. Actualiza e intenta de nuevo.'))} />)}
    {draft && <Card title="Ficha" picture="pedido">
      <Facts items={[
        ['Prenda', draft.garment], ['Talla', draft.size], ['Piezas', draft.quantity], ['Tela', sheet?.fabric], ['Cuello', draft.collar], ['Manga', draft.sleeve],
        ['Bolsas', draft.pockets], ['Alforzas', `${draft.frontPleats} al frente y ${draft.backPleats} en espalda, de ${draft.pleatWidth} cm`],
        ['Bordado', sheet?.embroideries?.length ? sheet.embroideries.map((item) =>
          [embroideryZoneLabels[item.zone], item.design, item.repeat > 1 && `${item.repeat} veces`, ...item.threads.map((thread) => thread.name)].filter(Boolean).join(' · ')).join('\n')
          : [sheet?.design, sheet?.thread].filter(Boolean).join(' · ') || 'Sin bordado'],
        ['Aprobada', sheet && `${shortDay(sheet.approvedAt)}, versión ${sheet.revision}`],
      ]} />
    </Card>}
    {canSell && sale && <Card title="Pagos" picture="dinero">
      {sale.totalCents > 0 && <Progress share={1 - order.balance * 100 / sale.totalCents} color={colors.action} label={`${Math.round(100 - order.balance * 10000 / sale.totalCents)} % pagado`} />}
      <Facts items={[['Total', price(sale.totalCents)], ['Saldo', price(Math.round(order.balance * 100))]]} />
      {sale.payments.map((payment, index) => <View key={`${payment.at}-${index}`} style={styles.payment}>
        <AppText style={styles.fill}>{payment.kind} · {shortDay(payment.at)}</AppText><AppText variant="strong">{price(payment.cents)}</AppText>
      </View>)}
      {order.balance > 0 && order.stage !== 'Entregado' && <Button icon="cash" label="Registrar abono" onPress={() => setPaying(true)} />}
      {sale.payments.length > 0 && <Button kind="secondary" icon="share" label="Enviar ticket al cliente" onPress={() => setSending(true)} />}
      <Sheet open={sending} title="Comprobante de pago" onClose={() => setSending(false)}><SendTicket phone={order.customerPhone} text={orderTicketText(name, order, settings?.ticketFooter)} /></Sheet>
      <AddPayment order={order} open={paying} onClose={() => setPaying(false)} />
    </Card>}
  </Page>
}

function OrderScreen() {
  const { folio } = useLocalSearchParams<{ folio: string }>()
  const { data, failed, retry } = useOrders()
  const order = data?.find((item) => item.id === folio)
  return <><Stack.Screen options={{ title: 'Pedido' }} />
    {order ? <OrderDetail order={order} /> : data ? <Message title="No encontramos este pedido" action={{ label: 'Volver', onPress: () => router.back() }} />
      : <Loading failed={failed} retry={retry} />}</>
}
export default withWorkshop(OrderScreen, ['isMaker'])

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { textAlign: 'center' },
  person: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48 },
  path: { flexDirection: 'row' },
  pathStep: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pathLine: { position: 'absolute', height: 3, left: '-50%', right: '50%', marginHorizontal: 22 },
  pathDot: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  picture: { height: 260, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  heading: { gap: space.xs, alignItems: 'flex-start' },
  payment: { flexDirection: 'row', gap: space.m },
})
