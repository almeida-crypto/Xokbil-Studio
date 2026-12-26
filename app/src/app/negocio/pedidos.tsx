import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { matchesSearch } from '../../../../front/src/lib/format'
import { useMaterials, useOrders, Loading, withWorkshop } from '../../lib/workshop'
import { OrderRow } from '../../ui/business'
import { SearchBox, Segments } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { Appear } from '../../ui/motion'
import { space } from '../../ui/theme'

const views = [{ value: 'curso', label: 'En curso', picture: 'maquina' }, { value: 'saldo', label: 'Con saldo', picture: 'cobrar' }, { value: 'entregados', label: 'Entregados', picture: 'entregada' }, { value: 'todos', label: 'Todos' }] as const
type OrdersView = (typeof views)[number]['value']

function OrdersScreen() {
  const { ver } = useLocalSearchParams<{ ver?: string }>()
  const [view, setView] = useState<OrdersView>(views.find(({ value }) => value === ver)?.value ?? 'curso')
  const [query, setQuery] = useState('')
  const { data, failed, refreshing, refresh, retry } = useOrders()
  const { data: materials } = useMaterials()
  if (!data) return <Loading failed={failed} retry={retry} />
  const rows = data.filter((order) => (view === 'todos' || (view === 'saldo' ? order.balance > 0 : (order.stage === 'Entregado') === (view === 'entregados')))
    && matchesSearch(`${order.id} ${order.customer} ${order.garment} ${order.specs}`, query))
  return <FlatList data={rows} keyExtractor={(order) => order.id} renderItem={({ item, index }) => <Appear index={index}><OrderRow order={item} canSell tones={materials} /></Appear>}
    contentContainerStyle={{ gap: space.m, padding: space.l, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled"
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ gap: space.m }}>
      <Button icon="plus" label="Nuevo pedido a medida" onPress={() => router.push('/negocio/nuevo-pedido')} />
      <SearchBox label="Buscar folio, cliente o prenda" value={query} onChange={setQuery} />
      <View style={{ marginHorizontal: -space.l }}><Segments options={views} value={view} onChange={setView} /></View>
      <AppText variant="small" muted>{rows.length} {rows.length === 1 ? 'pedido' : 'pedidos'}</AppText>
    </View>}
    ListEmptyComponent={<Message title="Nada por aquí" detail={query ? 'Prueba con otra búsqueda.' : 'No hay pedidos en esta vista.'} />} />
}
export default withWorkshop(OrdersScreen, ['isMaker', 'canSell'])
