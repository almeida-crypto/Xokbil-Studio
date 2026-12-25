import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { stages, type Stage } from '../../../../front/src/domain/orders'
import { useWorkshop } from '../../lib/business'
import { advance, advanceLabel, askToAdvance, deliveryBlocked } from '../../lib/production'
import { useAction } from '../../lib/useAction'
import { Loading, useOrders, withWorkshop } from '../../lib/workshop'
import { OrderRow } from '../../ui/business'
import { Notice, Segments } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { space } from '../../ui/theme'

const active = stages.filter((stage) => stage !== 'Entregado')

function ProductionScreen() {
  const { etapa } = useLocalSearchParams<{ etapa?: string }>()
  const { id, canSell } = useWorkshop()
  const [stage, setStage] = useState<Stage | ''>(active.find((value) => value === etapa) ?? '')
  const { data, failed, refreshing, refresh, retry } = useOrders()
  const { pending, error, run } = useAction()
  if (!data) return <Loading failed={failed} retry={retry} />
  const open = data.filter((order) => order.stage !== 'Entregado')
  const rows = open.filter((order) => !stage || order.stage === stage)
  const count = (value: Stage) => open.filter((order) => order.stage === value).length
  return <FlatList data={rows} keyExtractor={(order) => order.id} contentContainerStyle={{ gap: space.l, padding: space.l, paddingBottom: space.xxl }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ gap: space.m }}>
      <View style={{ marginHorizontal: -space.l }}><Segments<Stage | ''> value={stage} onChange={setStage}
        options={[{ value: '', label: `Todos (${open.length})` }, ...active.map((value) => ({ value, label: `${value} (${count(value)})` }))]} /></View>
      <Notice text={error} />
    </View>}
    renderItem={({ item }) => <View style={{ gap: space.s }}>
      <OrderRow order={item} canSell={canSell} />
      {deliveryBlocked(item) ? <AppText variant="small" muted>Liquida el saldo antes de entregar.</AppText>
        : <Button kind="secondary" icon="check" label={pending === item.id ? 'Guardando…' : advanceLabel(item) ?? ''} busy={pending !== ''}
          onPress={() => askToAdvance(item, () => void run(item.id, () => advance(id, item), 'No pudimos cambiar la etapa. Actualiza e intenta de nuevo.'))} />}
    </View>}
    ListEmptyComponent={<Message title="Sin pedidos en esta etapa" detail="Cuando un pedido llegue aquí, lo verás en esta lista." />} />
}
export default withWorkshop(ProductionScreen, ['canProduce'])
