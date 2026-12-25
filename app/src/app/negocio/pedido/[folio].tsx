import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { saveOrderPayment } from '../../../../../apis/orders'
import { embroideryZoneLabels, parseCents, type Order } from '../../../../../front/src/domain/orders'
import { useWorkshop } from '../../../lib/business'
import { shortDay } from '../../../lib/dates'
import { success } from '../../../lib/feedback'
import { advance, advanceLabel, askToAdvance, deliveryBlocked } from '../../../lib/production'
import { price } from '../../../lib/shops'
import { client } from '../../../lib/supabase'
import { useAction } from '../../../lib/useAction'
import { Loading, refreshWorkshop, useOrders, useSheetSnapshot, withWorkshop } from '../../../lib/workshop'
import { newId } from '../../../lib/webCrypto'
import { StageTag } from '../../../ui/business'
import { Card, Facts, Field, Notice, Page, Sheet } from '../../../ui/form'
import { AppText, Button, Chip, Message } from '../../../ui/kit'
import { DraftPicture } from '../../../ui/ProductPicture'
import { radius, space } from '../../../ui/theme'

function AddPayment({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const { id: workshop } = useWorkshop()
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
      onClose()
    }, 'No pudimos registrar el abono. Intenta de nuevo.')
  }

  return <Sheet open={open} title="Registrar abono" onClose={onClose}>
    <AppText>Saldo de {order.customer}: {price(Math.round(order.balance * 100))}</AppText>
    <Field label="Importe (MXN)" value={amount} onChangeText={(text) => { setAmount(text); setError(''); setRequest(newId()) }} keyboardType="decimal-pad" autoFocus />
    <Button kind="secondary" label="Liquidar todo" onPress={() => { setAmount(order.balance.toFixed(2)); setRequest(newId()) }} />
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : 'Guardar abono'} busy={pending !== ''} onPress={save} />
  </Sheet>
}

function OrderDetail({ order }: { order: Order }) {
  const { id: workshop, canSell, canProduce } = useWorkshop()
  const { pending, error, run } = useAction()
  const [back, setBack] = useState(false)
  const [paying, setPaying] = useState(false)
  const { sheet, sale } = order
  const draft = sheet?.draft ?? sale?.draft
  const snapshot = useSheetSnapshot(sheet)
  const next = advanceLabel(order)
  return <Page>
    {draft && <><View style={styles.picture}><DraftPicture draft={draft} snapshot={snapshot} back={back} /></View>
      <View style={styles.sides}><Chip label="Frente" selected={!back} onPress={() => setBack(false)} /><Chip label="Espalda" selected={back} onPress={() => setBack(true)} /></View></>}
    <View style={styles.heading}>
      <AppText variant="display" accessibilityRole="header">{order.id}</AppText>
      {canSell && <AppText variant="strong">{order.customer}</AppText>}
      <StageTag stage={order.stage} />
    </View>
    <Notice text={error} />
    {canProduce && next && (deliveryBlocked(order) ? <Notice tone="info" text="Liquida el saldo antes de entregar." />
      : <Button icon="check" label={pending === 'etapa' ? 'Guardando…' : next} busy={pending !== ''}
        onPress={() => askToAdvance(order, () => void run('etapa', () => advance(workshop, order), 'No pudimos cambiar la etapa. Actualiza e intenta de nuevo.'))} />)}
    {draft && <Card title="Ficha">
      <Facts items={[
        ['Prenda', draft.garment], ['Talla', draft.size], ['Piezas', draft.quantity], ['Tela', sheet?.fabric], ['Cuello', draft.collar], ['Manga', draft.sleeve],
        ['Bolsas', draft.pockets], ['Alforzas', `${draft.frontPleats} al frente y ${draft.backPleats} en espalda, de ${draft.pleatWidth} cm`],
        ['Bordado', sheet?.embroideries?.length ? sheet.embroideries.map((item) =>
          [embroideryZoneLabels[item.zone], item.design, item.repeat > 1 && `${item.repeat} veces`, ...item.threads.map((thread) => thread.name)].filter(Boolean).join(' · ')).join('\n')
          : [sheet?.design, sheet?.thread].filter(Boolean).join(' · ') || 'Sin bordado'],
        ['Aprobada', sheet && `${shortDay(sheet.approvedAt)}, versión ${sheet.revision}`],
      ]} />
    </Card>}
    {canSell && sale && <Card title="Pagos">
      <Facts items={[['Total', price(sale.totalCents)], ['Saldo', price(Math.round(order.balance * 100))]]} />
      {sale.payments.map((payment, index) => <View key={`${payment.at}-${index}`} style={styles.payment}>
        <AppText style={styles.fill}>{payment.kind} · {shortDay(payment.at)}</AppText><AppText variant="strong">{price(payment.cents)}</AppText>
      </View>)}
      {order.balance > 0 && order.stage !== 'Entregado' && <Button icon="cash" label="Registrar abono" onPress={() => setPaying(true)} />}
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
  picture: { height: 260, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s },
  heading: { gap: space.xs, alignItems: 'flex-start' },
  payment: { flexDirection: 'row', gap: space.m },
})
