import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import type { CounterSaleRecord } from '../../../../apis/sales'
import { saleTicketText } from '../../../../front/src/domain/tickets'
import { todayMerida } from '../../../../front/src/lib/format'
import { useWorkshop } from '../../lib/business'
import { shortMoment } from '../../lib/dates'
import { price } from '../../lib/shops'
import { Loading, useSales, useSettings, withWorkshop } from '../../lib/workshop'
import { Row } from '../../ui/business'
import { Facts, Segments, Sheet } from '../../ui/form'
import { AppText, Message, Tag } from '../../ui/kit'
import { Appear, Counter } from '../../ui/motion'
import { PictureTile } from '../../ui/Picture'
import { SendTicket } from '../../ui/SendTicket'
import { space } from '../../ui/theme'

function SaleSheet({ sale, onClose }: { sale: CounterSaleRecord; onClose: () => void }) {
  const { name } = useWorkshop()
  const { data: settings } = useSettings()
  return <Sheet open title={sale.folio} onClose={onClose}>
    <AppText muted>{[shortMoment(sale.createdAt), sale.customerName ?? 'Público general'].join(' · ')}</AppText>
    <Facts items={[
      ...sale.lines.map((line) => [`${line.quantity} × T. ${line.size}`, `${line.garment}\n${price(line.lineTotalCents)}`] as const),
      ['Descuento', sale.discountCents > 0 && `-${price(sale.discountCents)}`], ['Total', price(sale.totalCents)],
      ['Pago', sale.payments.map((payment) => `${payment.method}: ${price(payment.amountCents)}`).join('\n') || undefined],
      ['Cancelada', sale.cancelReason],
    ]} />
    {sale.status === 'completed' && <SendTicket phone={sale.customerPhone} text={saleTicketText(name, sale, settings?.ticketFooter)} />}
  </Sheet>
}

function SalesScreen() {
  const { venta } = useLocalSearchParams<{ venta?: string }>()
  const [view, setView] = useState<'hoy' | 'todas'>(venta ? 'todas' : 'hoy')
  const [open, setOpen] = useState(venta ?? '')
  const { data, failed, refreshing, refresh, retry } = useSales()
  if (!data) return <Loading failed={failed} retry={retry} />
  const today = todayMerida()
  const rows = view === 'todas' ? data : data.filter((sale) => todayMerida(new Date(sale.createdAt)) === today)
  const total = rows.reduce((sum, sale) => sum + (sale.status === 'completed' ? sale.totalCents : 0), 0)
  const selected = data.find(({ id }) => id === open)
  return <><FlatList data={rows} keyExtractor={(sale) => sale.id} contentContainerStyle={{ gap: space.m, padding: space.l, paddingBottom: space.xxl }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ gap: space.m }}>
      <View style={{ marginHorizontal: -space.l }}><Segments value={view} onChange={setView} options={[{ value: 'hoy', label: 'Hoy' }, { value: 'todas', label: 'Todas' }]} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}><PictureTile name="dinero" size={56} />
        <View><AppText variant="small" muted>{view === 'hoy' ? 'Vendido hoy' : 'Total de ventas'}</AppText><Counter value={total} format={price} variant="title" /></View></View>
    </View>}
    renderItem={({ item, index }) => {
      const pieces = item.lines.map((line) => `${line.quantity} × ${line.garment}, talla ${line.size}`).join('\n')
      const cancelled = item.status === 'cancelled'
      return <Appear index={index}><Row label={`Venta ${item.folio}, ${price(item.totalCents)}${cancelled ? ', cancelada' : ''}, ${pieces}`} onPress={() => setOpen(item.id)}>
        <View style={{ flexDirection: 'row', gap: space.m }}><AppText variant="strong" style={{ flex: 1 }}>{item.folio}</AppText><AppText variant="strong">{price(item.totalCents)}</AppText></View>
        <AppText variant="small" muted>{[shortMoment(item.createdAt), item.customerName, [...new Set(item.payments.map(({ method }) => method))].join(' y ')].filter(Boolean).join(' · ')}</AppText>
        <AppText variant="small">{pieces}</AppText>
        {cancelled && <View style={{ alignItems: 'flex-start' }}><Tag label="Cancelada" tone="out" /></View>}
      </Row></Appear>
    }}
    ListEmptyComponent={<Message picture="ticket" title={view === 'hoy' ? 'Aún no hay ventas hoy' : 'Aún no hay ventas'} detail="Las ventas de mostrador aparecen aquí." />} />
    {selected && <SaleSheet key={selected.id} sale={selected} onClose={() => setOpen('')} />}</>
}
export default withWorkshop(SalesScreen, ['canSell'])
