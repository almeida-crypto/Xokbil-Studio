import { useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { stages, type Stage } from '../../../../front/src/domain/orders'
import { useWorkshop } from '../../lib/business'
import { advance, advanceLabel, askToAdvance, deliveryBlocked } from '../../lib/production'
import { useAction } from '../../lib/useAction'
import { Loading, useMaterials, useOrders, withWorkshop } from '../../lib/workshop'
import { OrderRow, StageStrip } from '../../ui/business'
import { Notice } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { Appear } from '../../ui/motion'
import { space } from '../../ui/theme'

const active = stages.filter((stage) => stage !== 'Entregado')

function ProductionScreen() {
  const { etapa } = useLocalSearchParams<{ etapa?: string }>()
  const { id, canSell } = useWorkshop()
  const [stage, setStage] = useState<Stage | ''>(active.find((value) => value === etapa) ?? '')
  const { data, failed, refreshing, refresh, retry } = useOrders()
  const { data: materials } = useMaterials()
  const { pending, error, run } = useAction()
  if (!data) return <Loading failed={failed} retry={retry} />
  const open = data.filter((order) => order.stage !== 'Entregado')
  const rows = open.filter((order) => !stage || order.stage === stage)
  const counts = active.map((value) => ({ stage: value, count: open.filter((order) => order.stage === value).length }))
  return <FlatList data={rows} keyExtractor={(order) => order.id} contentContainerStyle={{ gap: space.l, padding: space.l, paddingBottom: space.xxl }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ gap: space.m }}>
      <View style={{ marginHorizontal: -space.l }}><StageStrip counts={counts} value={stage}
        onPress={(value) => setStage((current) => current === value ? '' : value as Stage)} /></View>
      <AppText variant="small" muted>{stage ? `${stage}: toca de nuevo para ver todos.` : `${open.length} ${open.length === 1 ? 'pedido en el taller' : 'pedidos en el taller'}. Toca una etapa para verla sola.`}</AppText>
      <Notice text={error} />
    </View>}
    renderItem={({ item, index }) => <Appear index={index} style={{ gap: space.s }}>
      <OrderRow order={item} canSell={canSell} tones={materials} />
      {deliveryBlocked(item) ? <AppText variant="small" muted>Liquida el saldo antes de entregar.</AppText>
        : <Button kind="secondary" icon="check" label={pending === item.id ? 'Guardando…' : advanceLabel(item) ?? ''} busy={pending !== ''}
          onPress={() => askToAdvance(item, () => void run(item.id, () => advance(id, item), 'No pudimos cambiar la etapa. Actualiza e intenta de nuevo.'))} />}
    </Appear>}
    ListEmptyComponent={<Message title="Sin pedidos en esta etapa" detail="Cuando un pedido llegue aquí, lo verás en esta lista." />} />
}
export default withWorkshop(ProductionScreen, ['canProduce'])
