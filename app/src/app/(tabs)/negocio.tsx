import { Redirect, router, useIsFocused, type Href } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadDashboardSnapshot } from '../../../../apis/reports'
import { greetingFor } from '../../../../front/src/domain/greeting'
import { activeStageBreakdown, isActiveOrder } from '../../../../front/src/domain/orders'
import { pendingSummary } from '../../../../front/src/domain/pending'
import { todayMerida } from '../../../../front/src/lib/format'
import { useBusiness, useWorkshop, useWorkshopRemote } from '../../lib/business'
import { setTheme } from '../../lib/appearance'
import { longToday } from '../../lib/dates'
import { price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { openUrl, webUrl } from '../../lib/web'
import { withWorkshop } from '../../lib/workshop'
import { StageStrip } from '../../ui/business'
import { Emblem } from '../../ui/Emblem'
import { Card, Choices, LinkRow, Notice } from '../../ui/form'
import { Icon } from '../../ui/Icon'
import { AppText, Button, Skeleton, Touchable } from '../../ui/kit'
import { Appear, Counter } from '../../ui/motion'
import { Picture, PictureTile, type PictureName } from '../../ui/Picture'
import { brand, radius, space, useTheme } from '../../ui/theme'

/** Pantalla de la app donde se resuelve cada pendiente; el resto se atiende en la página web. */
function taskRoute(to: string): Href | undefined {
  const [path, query = ''] = to.split('?')
  const params = new URLSearchParams(query)
  if (path === '/ventas') return '/negocio/ventas'
  if (path === '/solicitudes') return '/negocio/solicitudes'
  if (path === '/catalogo') return '/negocio/catalogo'
  if (path === '/produccion') return { pathname: '/negocio/produccion', params: { etapa: params.get('etapa') ?? undefined } }
  if (path === '/clientes') return query ? { pathname: '/negocio/pedidos', params: { ver: 'saldo' } } : '/negocio/clientes'
  if (path === '/pedidos' && !query) return '/negocio/pedidos'
  if (path === '/inventario') return { pathname: '/negocio/inventario', params: { tab: params.get('tab') ?? 'prendas' } }
  return undefined
}

const taskPictures: Record<string, PictureName> = {
  'today-sales': 'venta', 'client-requests': 'mensaje', ready: 'lista', balance: 'cobrar', 'expiring-quotes': 'espera', 'low-garments': 'prenda',
  'low-materials': 'tela', 'month-expenses': 'dinero', 'price-list': 'etiqueta', 'missing-colors': 'hilo', 'publish-catalog': 'tienda',
}

/** Acción principal del turno, grande y con dibujo. */
function MainAction({ label, picture, bright, onPress }: { label: string; picture: PictureName; bright?: boolean; onPress: () => void }) {
  return <View style={styles.fill}><Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={[styles.main, { backgroundColor: bright ? brand.jade : brand.sand }]}>
    <Picture name={picture} size={54} />
    <AppText variant="strong" color={brand.forest} style={styles.mainLabel}>{label}</AppText>
  </Touchable></View>
}

/** Sección del negocio: se reconoce por su dibujo antes de leerla. */
function Tile({ label, picture, count = 0, onPress }: { label: string; picture: PictureName; count?: number; onPress: () => void }) {
  const { colors } = useTheme()
  return <Touchable accessibilityRole="button" accessibilityLabel={count ? `${label}, ${count} por atender` : label} onPress={onPress}
    style={[styles.tile, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    <PictureTile name={picture} size={60} />
    <AppText variant="small" numberOfLines={2} style={styles.tileLabel}>{label}</AppText>
    {count > 0 && <View style={[styles.badge, { backgroundColor: colors.error }]}><AppText variant="small" color={colors.surface} style={styles.badgeText}>{count}</AppText></View>}
  </Touchable>
}

function Kpi({ label, value, picture, format, onPress }: { label: string; value: number; picture: PictureName; format?: (value: number) => string; onPress: () => void }) {
  const { colors } = useTheme()
  return <View style={styles.kpi}><Touchable accessibilityRole="button" accessibilityLabel={`${label}: ${format ? format(value) : value}`} onPress={onPress}
    style={[styles.kpiCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    <Picture name={picture} size={34} />
    <Counter value={value} format={format} variant="title" numberOfLines={1} adjustsFontSizeToFit />
    <AppText variant="small" muted>{label}</AppText>
  </Touchable></View>
}

function Home() {
  const { colors, dark } = useTheme()
  const insets = useSafeAreaInsets()
  const { memberships, choose } = useBusiness()
  const { id, name, role, kind, isAdmin, isMaker, canSell, canProduce } = useWorkshop()
  const { data, failed, refreshing, refresh, retry } = useWorkshopRemote('inicio', async (workshop, signal) => {
    const today = todayMerida()
    return pendingSummary(await loadDashboardSnapshot(client, workshop, role, today, `${today.slice(0, 7)}-01`, signal), role, kind, today)
  })
  const soldToday = data?.todaySales.reduce((sum, sale) => sum + sale.totalCents, 0) ?? 0
  const owed = data?.orders.reduce((sum, order) => sum + Math.max(0, Math.round(order.balance * 100)), 0) ?? 0
  const stages = data ? activeStageBreakdown(data.orders) : []
  const taskCount = (task: string) => data?.tasks.find((item) => item.id === task)?.count

  const sections: { label: string; picture: PictureName; to: Href; show: boolean; count?: number }[] = [
    { label: 'Pedidos', picture: 'pedido', to: '/negocio/pedidos', show: isMaker && canSell },
    { label: 'Producción', picture: 'maquina', to: '/negocio/produccion', show: canProduce },
    { label: 'Clientes', picture: 'clientes', to: '/negocio/clientes', show: canSell },
    { label: 'Solicitudes', picture: 'mensaje', to: '/negocio/solicitudes', show: canSell, count: taskCount('client-requests') },
    { label: 'Inventario', picture: 'caja', to: '/negocio/inventario', show: true },
    { label: 'Etiquetas', picture: 'etiqueta', to: '/negocio/etiquetas', show: true },
    { label: 'Ventas', picture: 'ticket', to: '/negocio/ventas', show: canSell },
    { label: 'Mi catálogo', picture: 'tienda', to: '/negocio/catalogo', show: isAdmin },
  ]

  return <View style={styles.fill}><ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} showsVerticalScrollIndicator={false}
    refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[brand.forest]} progressViewOffset={insets.top} />}>
    <View style={[styles.hero, { paddingTop: insets.top + space.l }]}>
      <View style={styles.art}><Emblem size={210} /></View>
      <View style={styles.heroTop}>
        <View style={styles.fill}>
          <AppText variant="small" color={brand.jade} style={styles.bold}>{greetingFor(new Date().getHours())} · {longToday()}</AppText>
          <AppText variant="display" color={brand.sand} accessibilityRole="header">{name}</AppText>
        </View>
        <Touchable accessibilityRole="button" accessibilityLabel={dark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'} onPress={() => setTheme(dark ? 'light' : 'dark')} style={styles.theme}>
          <Picture name={dark ? 'sol' : 'luna'} size={28} />
        </Touchable>
      </View>
      <View style={styles.actions}>
        {canSell ? <>
          <MainAction bright label="Nueva venta" picture="venta" onPress={() => router.push('/negocio/venta')} />
          {isMaker ? <MainAction label="Pedido a medida" picture="nuevo" onPress={() => router.push('/negocio/nuevo-pedido')} />
            : <MainAction label="Imprimir etiquetas" picture="etiqueta" onPress={() => router.push('/negocio/etiquetas')} />}
        </> : <>
          <MainAction bright label="Avanzar pedidos" picture="maquina" onPress={() => router.push('/negocio/produccion')} />
          <MainAction label="Inventario" picture="caja" onPress={() => router.push('/negocio/inventario')} />
        </>}
      </View>
    </View>
    <View style={styles.page}>
      {memberships.length > 1 && <Choices label="Negocio abierto" value={id} onChange={choose} options={memberships.map((item) => ({ value: item.id, label: item.name }))} />}
      <View style={styles.tiles}>
        {sections.filter(({ show }) => show).map(({ label, picture, to, count }, index) => <Appear key={label} index={index} style={styles.tileCell}>
          <Tile label={label} picture={picture} count={count} onPress={() => router.push(to)} />
        </Appear>)}
      </View>
      {failed && <><Notice text={data ? 'Sin conexión. Ves los últimos datos cargados.' : 'No pudimos cargar tu negocio. Revisa tu internet.'} />
        <Button kind="secondary" label="Reintentar" onPress={() => void retry()} /></>}
      {!data && !failed && <><Skeleton style={{ height: 96 }} /><Skeleton style={{ height: 180 }} /></>}
      {data && <>
        {canProduce && stages.some(({ count }) => count) && <Appear index={2} style={styles.block}>
          <AppText variant="title" accessibilityRole="header">Pedidos en el taller</AppText>
          <View style={styles.bleed}><StageStrip counts={stages} onPress={(etapa) => router.push({ pathname: '/negocio/produccion', params: { etapa } })} /></View>
        </Appear>}
        <Appear index={3} style={styles.kpis}>
          {isMaker ? <>
            <Kpi picture="pedido" label="Pedidos activos" value={data.orders.filter(isActiveOrder).length} onPress={() => router.push(canSell ? '/negocio/pedidos' : '/negocio/produccion')} />
            {canSell && <Kpi picture="cobrar" label="Por cobrar" value={owed} format={price} onPress={() => router.push({ pathname: '/negocio/pedidos', params: { ver: 'saldo' } })} />}
          </> : <Kpi picture="alerta" label="Prendas agotadas" value={data.soldOut} onPress={() => router.push('/negocio/inventario')} />}
          {canSell && <Kpi picture="dinero" label="Vendido hoy" value={soldToday} format={price} onPress={() => router.push('/negocio/ventas')} />}
          <Kpi picture="prenda" label="Prendas en existencia" value={data.finishedStock} onPress={() => router.push('/negocio/inventario')} />
        </Appear>
        <Appear index={4}><Card title="Por atender">
          {data.tasks.length ? data.tasks.map((task) => {
            const route = taskRoute(task.to)
            return <LinkRow key={task.id} picture={taskPictures[task.id] ?? 'alerta'} label={task.label} detail={route ? undefined : 'Se abre en la página web'} value={task.countText ?? String(task.count)}
              tone={task.tone === 'error' ? colors.error : task.tone === 'warning' ? colors.warning : undefined}
              onPress={() => route ? router.push(route) : void openUrl(`${webUrl}/#${task.to}`)} />
          }) : <View style={styles.calm}><Picture name="lista" size={72} /><AppText variant="strong">Todo está al día</AppText></View>}
        </Card></Appear>
      </>}
      <Touchable accessibilityRole="link" accessibilityLabel="Reportes, compras y gastos: abrir la página web" onPress={() => void openUrl(webUrl)} style={styles.web}>
        <AppText variant="small" muted style={styles.fill}>Reportes, compras, gastos, cotizaciones y preferencias están en la página web.</AppText>
        <Icon name="chevron" color={colors.muted} size={20} />
      </Touchable>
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
  hero: { backgroundColor: brand.forest, paddingHorizontal: space.l, paddingBottom: space.xl, gap: space.l, borderBottomLeftRadius: radius.l, borderBottomRightRadius: radius.l, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.m },
  theme: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#22413A' },
  art: { position: 'absolute', right: -70, top: 10, opacity: 0.12 },
  bold: { fontWeight: '700' },
  actions: { flexDirection: 'row', gap: space.m },
  main: { borderRadius: radius.l, padding: space.l, gap: space.s, minHeight: 124, justifyContent: 'space-between' },
  mainLabel: { fontSize: 18, lineHeight: 23, fontWeight: '700' },
  page: { padding: space.l, gap: space.xl },
  block: { gap: space.m },
  bleed: { marginHorizontal: -space.l },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  tileCell: { flexGrow: 1, flexBasis: '28%' },
  tile: { borderWidth: 1, borderRadius: radius.m, paddingVertical: space.m, paddingHorizontal: space.xs, alignItems: 'center', gap: space.s },
  tileLabel: { fontWeight: '600', textAlign: 'center' },
  badge: { position: 'absolute', top: 6, right: 8, minWidth: 24, height: 24, borderRadius: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontWeight: '700', lineHeight: 18 },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: space.m },
  kpi: { flexGrow: 1, flexBasis: '45%' },
  kpiCard: { borderWidth: 1, borderRadius: radius.m, padding: space.l, gap: 2 },
  calm: { alignItems: 'center', gap: space.s, padding: space.m },
  web: { flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48 },
})
