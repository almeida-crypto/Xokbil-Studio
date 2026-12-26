import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { useWorkshop } from '../../lib/business'
import { Loading, owedByCustomer, useCustomers, useOrders, withWorkshop } from '../../lib/workshop'
import { CustomerRow } from '../../ui/business'
import { customerMatches, NewCustomer } from '../../ui/customers'
import { SearchBox, Segments } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { Appear } from '../../ui/motion'
import { price } from '../../lib/shops'
import { space } from '../../ui/theme'

const open = (id: string) => router.push({ pathname: '/negocio/cliente/[id]', params: { id } })

function CustomersScreen() {
  const { isMaker } = useWorkshop()
  const [view, setView] = useState<'todos' | 'saldo'>('todos')
  const [query, setQuery] = useState('')
  const [adding, setAdding] = useState(false)
  const { data, failed, refreshing, refresh, retry } = useCustomers()
  const orders = useOrders()
  const owed = useMemo(() => owedByCustomer(orders.data), [orders.data])
  if (!data) return <Loading failed={failed} retry={retry} />
  const rows = data.filter((customer) => customerMatches(customer, query) && (view === 'todos' || owed.has(customer.id)))
  if (view === 'saldo') rows.sort((a, b) => (owed.get(b.id) ?? 0) - (owed.get(a.id) ?? 0))
  const total = [...owed.values()].reduce((sum, cents) => sum + cents, 0)
  return <>
    <FlatList data={rows} keyExtractor={(customer) => customer.id} contentContainerStyle={{ gap: space.m, padding: space.l, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void refresh(); void orders.retry() }} />}
      ListHeaderComponent={<View style={{ gap: space.m }}>
        <Button icon="plus" label="Nuevo cliente" onPress={() => setAdding(true)} />
        <SearchBox label="Buscar por nombre o teléfono" value={query} onChange={setQuery} />
        {isMaker && <View style={{ marginHorizontal: -space.l }}><Segments value={view} onChange={setView} options={[
          { value: 'todos', label: `Todos (${data.length})`, picture: 'clientes' }, { value: 'saldo', label: `Con saldo (${owed.size})`, picture: 'cobrar' },
        ]} /></View>}
        {view === 'saldo' && total > 0 && <AppText variant="small" muted>Entre todos te deben {price(total)}.</AppText>}
      </View>}
      renderItem={({ item, index }) => <Appear index={index}><CustomerRow customer={item} owedCents={owed.get(item.id) ?? 0} onPress={() => open(item.id)} /></Appear>}
      ListEmptyComponent={<Message picture="clientes" title={query ? 'Ningún cliente coincide' : view === 'saldo' ? 'Nadie te debe' : 'Aún no hay clientes'}
        detail={query ? 'Revisa el nombre o regístralo como nuevo.' : view === 'saldo' ? 'Todos los pedidos están pagados.' : isMaker ? 'Registra al primero para tomar su pedido y enviarle sus tickets.' : 'Registra al primero para enviarle sus tickets.'} />} />
    {adding && <NewCustomer onClose={() => setAdding(false)} onSaved={(customer) => { setAdding(false); open(customer.id) }} />}
  </>
}
export default withWorkshop(CustomersScreen, ['canSell'])
