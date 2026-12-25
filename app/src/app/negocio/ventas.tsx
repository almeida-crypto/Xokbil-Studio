import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { loadCounterSales } from '../../../../apis/sales'
import { todayMerida } from '../../../../front/src/lib/format'
import { useWorkshopRemote } from '../../lib/business'
import { shortMoment } from '../../lib/dates'
import { price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { Loading, withWorkshop } from '../../lib/workshop'
import { Row } from '../../ui/business'
import { Segments } from '../../ui/form'
import { AppText, Message, Tag } from '../../ui/kit'
import { space } from '../../ui/theme'

function SalesScreen() {
  const [view, setView] = useState<'hoy' | 'todas'>('hoy')
  const { data, failed, refreshing, refresh, retry } = useWorkshopRemote('ventas', (workshop, signal) => loadCounterSales(client, workshop, signal))
  if (!data) return <Loading failed={failed} retry={retry} />
  const today = todayMerida()
  const rows = view === 'todas' ? data : data.filter((sale) => todayMerida(new Date(sale.createdAt)) === today)
  const total = rows.reduce((sum, sale) => sum + (sale.status === 'completed' ? sale.totalCents : 0), 0)
  return <FlatList data={rows} keyExtractor={(sale) => sale.id} contentContainerStyle={{ gap: space.m, padding: space.l, paddingBottom: space.xxl }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ gap: space.m }}>
      <View style={{ marginHorizontal: -space.l }}><Segments value={view} onChange={setView} options={[{ value: 'hoy', label: 'Hoy' }, { value: 'todas', label: 'Todas' }]} /></View>
      <AppText variant="title">{price(total)}</AppText>
    </View>}
    renderItem={({ item }) => {
      const pieces = item.lines.map((line) => `${line.quantity} × ${line.garment}, talla ${line.size}`).join('\n')
      const cancelled = item.status === 'cancelled'
      return <Row label={`Venta ${item.folio}, ${price(item.totalCents)}${cancelled ? ', cancelada' : ''}, ${pieces}`}>
        <View style={{ flexDirection: 'row', gap: space.m }}><AppText variant="strong" style={{ flex: 1 }}>{item.folio}</AppText><AppText variant="strong">{price(item.totalCents)}</AppText></View>
        <AppText variant="small" muted>{[shortMoment(item.createdAt), item.customerName, [...new Set(item.payments.map(({ method }) => method))].join(' y ')].filter(Boolean).join(' · ')}</AppText>
        <AppText variant="small">{pieces}</AppText>
        {cancelled && <View style={{ alignItems: 'flex-start' }}><Tag label="Cancelada" tone="out" /></View>}
      </Row>
    }}
    ListEmptyComponent={<Message title={view === 'hoy' ? 'Aún no hay ventas hoy' : 'Aún no hay ventas'} detail="Las ventas de mostrador aparecen aquí." />} />
}
export default withWorkshop(SalesScreen, ['canSell'])
