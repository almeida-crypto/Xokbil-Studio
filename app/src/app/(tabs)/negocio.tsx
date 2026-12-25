import { Redirect, router, useIsFocused, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadDashboardSnapshot } from '../../../../apis/reports'
import { greetingFor } from '../../../../front/src/domain/greeting'
import { activeStageBreakdown, isActiveOrder } from '../../../../front/src/domain/orders'
import { pendingSummary, type PendingSummary } from '../../../../front/src/domain/pending'
import { money, todayMerida } from '../../../../front/src/lib/format'
import { useBusiness, useWorkshop, useWorkshopRemote } from '../../lib/business'
import { longToday } from '../../lib/dates'
import { client } from '../../lib/supabase'
import { openUrl, webUrl } from '../../lib/web'
import { withWorkshop } from '../../lib/workshop'
import { Emblem } from '../../ui/Emblem'
import { Card, Choices, LinkRow, Notice } from '../../ui/form'
import { type IconName } from '../../ui/Icon'
import { AppText, Button, Skeleton, Touchable } from '../../ui/kit'
import { brand, radius, space, stageColors, useTheme } from '../../ui/theme'

/** Pantalla de la app donde se resuelve cada pendiente; el resto se atiende en la página web. */
function taskRoute(to: string): Href | undefined {
  const [path, query = ''] = to.split('?')
  const params = new URLSearchParams(query)
  if (path === '/ventas') return '/negocio/ventas'
  if (path === '/solicitudes') return '/negocio/solicitudes'
  if (path === '/catalogo') return '/negocio/catalogo'
  if (path === '/produccion') return { pathname: '/negocio/produccion', params: { etapa: params.get('etapa') ?? undefined } }
  if (path === '/clientes') return { pathname: '/negocio/pedidos', params: { ver: 'saldo' } }
  if (path === '/pedidos' && !query) return '/negocio/pedidos'
  if (path === '/inventario') return { pathname: '/negocio/inventario', params: { tab: params.get('tab') ?? 'prendas' } }
  return undefined
}

function Kpi({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const { colors } = useTheme()
  return <View style={styles.kpi}><Touchable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress}
    style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    <AppText variant="title" numberOfLines={1} adjustsFontSizeToFit>{value}</AppText><AppText variant="small" muted>{label}</AppText>
  </Touchable></View>
}

function Stages({ data }: { data: PendingSummary }) {
  const { colors } = useTheme()
  const rows = activeStageBreakdown(data.orders)
  if (!rows.some(({ count }) => count)) return null
  return <Card title="Pedidos en el taller">
    <View style={styles.bar} importantForAccessibility="no-hide-descendants">
      {rows.map(({ stage, count }, index) => count > 0 && <Animated.View key={stage} entering={FadeInRight.delay(120 + index * 70).duration(320)}
        style={{ flex: count, backgroundColor: stageColors(colors, stage)[1] }} />)}
    </View>
    {rows.map(({ stage, count }) => <LinkRow key={stage} label={stage} value={String(count)}
      onPress={() => router.push({ pathname: '/negocio/produccion', params: { etapa: stage } })} />)}
  </Card>
}

function Home() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { memberships, choose } = useBusiness()
  const { id, name, role, kind, isAdmin, isMaker, canSell, canProduce } = useWorkshop()
  const { data, failed, refreshing, refresh, retry } = useWorkshopRemote('inicio', async (workshop, signal) => {
    const today = todayMerida()
    return pendingSummary(await loadDashboardSnapshot(client, workshop, role, today, `${today.slice(0, 7)}-01`, signal), role, kind, today)
  })
  const soldToday = data?.todaySales.reduce((sum, sale) => sum + sale.totalCents, 0) ?? 0
  const owed = data?.orders.reduce((sum, order) => sum + Math.max(0, order.balance), 0) ?? 0
  const requests = data?.tasks.find((task) => task.id === 'client-requests')?.count

  const sections: { label: string; detail: string; icon: IconName; to: Href; show: boolean; value?: string }[] = [
    { label: 'Pedidos', detail: 'Saldos, abonos y ficha de cada pedido', icon: 'orders', to: '/negocio/pedidos', show: isMaker && canSell },
    { label: 'Producción', detail: 'Avanza cada pedido de etapa', icon: 'board', to: '/negocio/produccion', show: canProduce },
    { label: 'Solicitudes de clientes', detail: 'Diseños, apartados y mayoreo', icon: 'people', to: '/negocio/solicitudes', show: canSell, value: requests ? String(requests) : undefined },
    { label: 'Inventario', detail: isMaker ? 'Prendas, telas, hilos y bordados' : 'Prendas y existencias', icon: 'box', to: '/negocio/inventario', show: true },
    { label: 'Ventas', detail: 'Lo vendido en mostrador', icon: 'receipt', to: '/negocio/ventas', show: canSell },
    { label: 'Mi catálogo', detail: 'Publica tu tienda y tus prendas', icon: 'share', to: '/negocio/catalogo', show: isAdmin },
  ]

  return <View style={styles.fill}><ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} showsVerticalScrollIndicator={false}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[brand.forest]} progressViewOffset={insets.top} />}>
    <View style={[styles.hero, { paddingTop: insets.top + space.l }]}>
      <View style={styles.art}><Emblem size={210} /></View>
      <AppText variant="small" color={brand.jade} style={styles.bold}>{greetingFor(new Date().getHours())} · {longToday()}</AppText>
      <AppText variant="display" color={brand.sand} accessibilityRole="header">{name}</AppText>
      {canSell && <View style={styles.heroAction}><Button label="Nueva venta" icon="cart" onPress={() => router.push('/negocio/venta')} /></View>}
    </View>
    <View style={styles.page}>
      {memberships.length > 1 && <Choices label="Negocio abierto" value={id} onChange={choose} options={memberships.map((item) => ({ value: item.id, label: item.name }))} />}
      {failed && <><Notice text={data ? 'Sin conexión. Ves los últimos datos cargados.' : 'No pudimos cargar tu negocio. Revisa tu internet.'} />
        <Button kind="secondary" label="Reintentar" onPress={() => void retry()} /></>}
      {!data && !failed && <><Skeleton style={{ height: 96 }} /><Skeleton style={{ height: 180 }} /></>}
      {data && <Animated.View entering={FadeInDown.duration(340)} style={styles.block}>
        <View style={styles.kpis}>
          {isMaker ? <>
            <Kpi label="Pedidos activos" value={String(data.orders.filter(isActiveOrder).length)} onPress={() => router.push(canSell ? '/negocio/pedidos' : '/negocio/produccion')} />
            {canSell && <Kpi label="Por cobrar" value={money.format(owed)} onPress={() => router.push({ pathname: '/negocio/pedidos', params: { ver: 'saldo' } })} />}
          </> : <Kpi label="Prendas agotadas" value={String(data.soldOut)} onPress={() => router.push('/negocio/inventario')} />}
          {canSell && <Kpi label="Vendido hoy" value={money.format(soldToday / 100)} onPress={() => router.push('/negocio/ventas')} />}
          <Kpi label="Prendas en existencia" value={String(data.finishedStock)} onPress={() => router.push('/negocio/inventario')} />
        </View>
        <Card title="Por atender">
          {data.tasks.length ? data.tasks.map((task) => {
            const route = taskRoute(task.to)
            return <LinkRow key={task.id} label={task.label} detail={route ? undefined : 'Se abre en la página web'} value={task.countText ?? String(task.count)}
              tone={task.tone === 'error' ? colors.error : task.tone === 'warning' ? colors.warning : undefined}
              onPress={() => route ? router.push(route) : void openUrl(`${webUrl}/#${task.to}`)} />
          }) : <AppText muted>Todo está al día.</AppText>}
        </Card>
        {canProduce && <Stages data={data} />}
      </Animated.View>}
      <Card title="Tu negocio">
        {sections.filter(({ show }) => show).map(({ show: _show, to, ...row }) => <LinkRow key={row.label} {...row} onPress={() => router.push(to)} />)}
      </Card>
      <AppText variant="small" muted>Reportes, compras, gastos, cotizaciones y preferencias siguen en la página web.</AppText>
    </View>
  </ScrollView>
  {/* La hora y la batería se siguen leyendo al bajar. */}
  <View pointerEvents="none" style={[styles.top, { height: insets.top }]} /></View>
}

const Screen = withWorkshop(Home)

export default function BusinessTab() {
  const focused = useIsFocused()
  const { current, status } = useBusiness()
  if (!current && status !== 'loading') return <Redirect href="/" />
  return <>{focused && <StatusBar style="light" />}<Screen /></>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: brand.forest },
  hero: { backgroundColor: brand.forest, paddingHorizontal: space.l, paddingBottom: space.xl, gap: space.xs, borderBottomLeftRadius: radius.l, borderBottomRightRadius: radius.l, overflow: 'hidden' },
  art: { position: 'absolute', right: -70, top: 10, opacity: 0.16 },
  bold: { fontWeight: '700' },
  heroAction: { marginTop: space.l },
  page: { padding: space.l, gap: space.l },
  block: { gap: space.l },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  kpi: { flexGrow: 1, flexBasis: '45%' },
  kpiCard: { borderWidth: 1, borderRadius: radius.m, padding: space.l, minHeight: 88, justifyContent: 'center' },
  bar: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
})
