import { router, useLocalSearchParams } from 'expo-router'
import { Linking, StyleSheet, View } from 'react-native'
import { useWorkshop } from '../../../lib/business'
import { shortDay } from '../../../lib/dates'
import { toast } from '../../../lib/feedback'
import { openWhatsApp, price } from '../../../lib/shops'
import { Loading, owedByCustomer, useCustomers, useMaterials, useOrders, useSales, withWorkshop } from '../../../lib/workshop'
import { Avatar, OrderRow, Row } from '../../../ui/business'
import { Actions, Card, Page } from '../../../ui/form'
import { AppText, Button, Message, Tag } from '../../../ui/kit'
import { Appear } from '../../../ui/motion'
import { PictureTile } from '../../../ui/Picture'
import { space } from '../../../ui/theme'

function CustomerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { name: shop, isMaker } = useWorkshop()
  const customers = useCustomers()
  const orders = useOrders()
  const sales = useSales()
  const { data: materials } = useMaterials()
  const customer = customers.data?.find((item) => item.id === id)
  if (!customers.data) return <Loading failed={customers.failed} retry={customers.retry} />
  if (!customer) return <Message title="No encontramos este cliente" action={{ label: 'Volver', onPress: () => router.back() }} />
  const owed = owedByCustomer(orders.data).get(id) ?? 0
  const mine = isMaker ? orders.data?.filter((order) => order.customerId === id) : undefined
  const bought = sales.data?.filter((sale) => sale.customerId === id && sale.status === 'completed')
  const first = customer.name.split(' ')[0]
  const greeting = `Hola, ${first}. Te escribimos de ${shop}.${owed > 0 ? ` Tu saldo pendiente es de ${price(owed)}.` : ''}`

  return <Page>
    <View style={styles.top}>
      <Avatar name={customer.name} size={88} />
      <AppText variant="display" accessibilityRole="header" style={styles.center}>{customer.name}</AppText>
      <AppText muted>{[customer.phone || 'Sin teléfono', customer.usualSize && `Talla ${customer.usualSize}`].filter(Boolean).join(' · ')}</AppText>
      {isMaker && orders.data && <Tag label={owed > 0 ? `Debe ${price(owed)}` : 'Sin saldo pendiente'} tone={owed > 0 ? 'wait' : 'ok'} />}
    </View>
    {isMaker && <Button icon="plus" label="Tomar pedido a medida" onPress={() => router.push({ pathname: '/negocio/nuevo-pedido', params: { cliente: id } })} />}
    {customer.phone !== '' && <Actions>
      <View style={styles.half}><Button kind="secondary" icon="share" label="WhatsApp" onPress={() => void openWhatsApp(customer.phone, greeting)} /></View>
      <View style={styles.half}><Button kind="secondary" icon="phone" label="Llamar" onPress={() => { Linking.openURL(`tel:${customer.phone}`).catch(() => toast('No pudimos abrir el teléfono.')) }} /></View>
    </Actions>}
    {isMaker && <View style={styles.list}>
      <AppText variant="title" accessibilityRole="header">Pedidos</AppText>
      {mine?.map((order, index) => <Appear key={order.id} index={index}><OrderRow order={order} canSell tones={materials} /></Appear>)}
      {!mine?.length && <AppText muted>{orders.data ? 'Todavía no tiene pedidos a medida.' : orders.failed ? 'No pudimos cargar sus pedidos.' : 'Cargando pedidos…'}</AppText>}
    </View>}
    <Card title="Compras en mostrador" picture="venta">
      {bought?.map((sale) => <Row key={sale.id} label={`${sale.folio}, ${price(sale.totalCents)}`} onPress={() => router.push({ pathname: '/negocio/ventas', params: { venta: sale.id } })}>
        <View style={styles.sale}><PictureTile name="ticket" size={40} />
          <View style={styles.fill}><AppText variant="strong">{sale.folio}</AppText><AppText variant="small" muted>{shortDay(sale.createdAt)}</AppText></View>
          <AppText variant="strong">{price(sale.totalCents)}</AppText></View>
      </Row>)}
      {!bought?.length && <AppText muted>{sales.data ? 'Todavía no tiene compras.' : sales.failed ? 'No pudimos cargar sus compras.' : 'Cargando compras…'}</AppText>}
    </Card>
  </Page>
}
export default withWorkshop(CustomerScreen, ['canSell'])

const styles = StyleSheet.create({
  fill: { flex: 1 },
  half: { flex: 1, minWidth: 140 },
  top: { alignItems: 'center', gap: space.s },
  center: { textAlign: 'center' },
  list: { gap: space.m },
  sale: { flexDirection: 'row', alignItems: 'center', gap: space.m },
})
