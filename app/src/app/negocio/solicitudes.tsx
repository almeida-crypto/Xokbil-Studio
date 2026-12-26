import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, View } from 'react-native'
import { requestKindLabels, requestTitle, requestView, type RequestView } from '../../../../front/src/domain/clients'
import { price } from '../../lib/shops'
import { Loading, shopRequestLabel, useShopRequests, withWorkshop } from '../../lib/workshop'
import { Row } from '../../ui/business'
import { Segments } from '../../ui/form'
import { AppText, Message, Tag } from '../../ui/kit'
import { RequestPicture } from '../../ui/ProductPicture'
import { Appear } from '../../ui/motion'
import { RequestTag } from '../../ui/RequestDetails'
import { space } from '../../ui/theme'

const views: { value: RequestView; label: string; empty: string }[] = [
  { value: 'pending', label: 'Por atender', empty: 'No hay solicitudes por atender' },
  { value: 'active', label: 'En curso', empty: 'No hay solicitudes en curso' },
  { value: 'closed', label: 'Cerradas', empty: 'Aún no hay solicitudes cerradas' },
]

function RequestsScreen() {
  const [view, setView] = useState<RequestView>('pending')
  const { data, failed, refreshing, refresh, retry } = useShopRequests()
  if (!data) return <Loading failed={failed} retry={retry} />
  const rows = data.filter((request) => requestView(request) === view)
  return <FlatList data={rows} keyExtractor={(request) => request.id} contentContainerStyle={{ gap: space.m, padding: space.l, paddingBottom: space.xxl }}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
    ListHeaderComponent={<View style={{ marginHorizontal: -space.l }}><Segments value={view} onChange={setView} options={views.map(({ value, label }) => {
      const count = data.filter((request) => requestView(request) === value).length
      return { value, label: count ? `${label} (${count})` : label }
    })} /></View>}
    renderItem={({ item, index }) => <Appear index={index}><Row label={`${requestTitle(item)}, ${item.contactName}, ${item.folio}`} picture={<RequestPicture request={item} />}
      onPress={() => router.push({ pathname: '/negocio/solicitud/[id]', params: { id: item.id } })}>
      <AppText variant="strong" numberOfLines={2}>{requestTitle(item)}</AppText>
      <AppText variant="small" muted>{item.folio} · {requestKindLabels[item.kind]} · {item.quantity} pza.</AppText>
      <AppText variant="small">{item.contactName}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        <RequestTag status={item.status} label={shopRequestLabel(item)} />{item.totalCents !== undefined && <Tag label={price(item.totalCents)} />}
      </View>
    </Row></Appear>}
    ListEmptyComponent={<Message picture="mensaje" title={views.find(({ value }) => value === view)?.empty ?? ''}
      detail={data.length ? undefined : 'Activa las solicitudes en Mi catálogo para empezar a recibirlas.'} />} />
}
export default withWorkshop(RequestsScreen, ['canSell'])
