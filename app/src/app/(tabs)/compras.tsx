import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { clientNextStep, requestKindLabels, requestTitle, type ClientRequest } from '../../../../front/src/domain/clients'
import { clientLabel, useClientRequests } from '../../lib/client'
import { price } from '../../lib/shops'
import { Segments } from '../../ui/form'
import { Gate } from '../../ui/Gate'
import { AppText, Message, Skeleton, Tag, Touchable } from '../../ui/kit'
import { RequestPicture } from '../../ui/ProductPicture'
import { RequestTag } from '../../ui/RequestDetails'
import { radius, space, useTheme } from '../../ui/theme'

function RequestCard({ request, index }: { request: ClientRequest; index: number }) {
  const { colors } = useTheme()
  const title = requestTitle(request)
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 6) * 45).duration(340)}>
    <Touchable accessibilityRole="button" accessibilityLabel={`${title}, ${request.shopName}. ${clientNextStep(request)}`}
      onPress={() => router.push({ pathname: '/compra/[id]', params: { id: request.id } })}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={styles.thumb}><RequestPicture request={request} /></View>
      <View style={styles.body}>
        <AppText variant="strong" numberOfLines={2}>{title}</AppText>
        <AppText variant="small" muted>{[request.folio, requestKindLabels[request.kind], request.shopName].filter(Boolean).join(' · ')}</AppText>
        <AppText variant="small">{clientNextStep(request)}</AppText>
        <View style={styles.tags}>
          <RequestTag status={request.status} label={clientLabel(request)} />
          {request.totalCents !== undefined && <Tag label={price(request.totalCents)} />}
        </View>
      </View>
    </Touchable>
  </Animated.View>
}

function Requests() {
  const [view, setView] = useState<'solicitudes' | 'guardados'>('solicitudes')
  const { data, failed, refreshing, refresh, retry } = useClientRequests()
  const drafts = data?.filter(({ status }) => status === 'draft') ?? []
  const rows = view === 'guardados' ? drafts : data?.filter(({ status }) => status !== 'draft') ?? []
  return <>
    <Segments value={view} onChange={setView} options={[
      { value: 'solicitudes', label: 'Solicitudes' }, { value: 'guardados', label: drafts.length ? `Guardados (${drafts.length})` : 'Guardados' },
    ]} />
    <FlatList data={rows} keyExtractor={(request) => request.id} renderItem={({ item, index }) => <RequestCard request={item} index={index} />}
      contentContainerStyle={styles.list} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      ListEmptyComponent={data
        ? <Message title={view === 'guardados' ? 'Aún no guardas diseños' : 'Aún no tienes solicitudes'}
          detail="Entra a una tienda para diseñar tu guayabera, apartar una prenda o pedir por mayoreo."
          action={{ label: 'Ver tiendas', onPress: () => router.navigate('/') }} />
        : failed ? <Message title="Sin conexión" detail="No pudimos cargar tus solicitudes." action={{ label: 'Reintentar', onPress: () => void retry() }} />
          : <>{[0, 1, 2].map((item) => <Skeleton key={item} style={{ height: 132, marginBottom: space.m }} />)}</>} />
  </>
}

export default function PurchasesScreen() {
  const insets = useSafeAreaInsets()
  return <View style={[styles.fill, { paddingTop: insets.top + space.xl }]}>
    <AppText variant="display" accessibilityRole="header" style={styles.heading}>Mis guayaberas</AppText>
    <Gate title="Entra para ver tus pedidos" reason="Aquí sigues tus diseños, apartados y pedidos de mayoreo." back="/compras"><Requests /></Gate>
  </View>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  heading: { paddingHorizontal: space.l, paddingBottom: space.s },
  list: { padding: space.l, paddingTop: space.m, gap: space.m },
  card: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  thumb: { width: 104, minHeight: 132 },
  body: { flex: 1, padding: space.m, gap: space.xs },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: space.xs },
})
