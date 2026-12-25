import { Redirect, router, useIsFocused } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from 'react-native'
import { Image } from 'expo-image'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { PublicShopSummary } from '../../../../front/src/domain/shops'
import { matchesSearch } from '../../../../front/src/lib/format'
import { useBusiness } from '../../lib/business'
import { useFavorites } from '../../lib/client'
import { useShops } from '../../lib/shops'
import { Emblem } from '../../ui/Emblem'
import { Icon } from '../../ui/Icon'
import { AppText, Message, Skeleton, Tag, Touchable } from '../../ui/kit'
import { brand, radius, space, useTheme } from '../../ui/theme'

function ShopCard({ shop, index, favorite }: { shop: PublicShopSummary; index: number; favorite: boolean }) {
  const { colors } = useTheme()
  const pieces = `${shop.productCount} ${shop.productCount === 1 ? 'prenda' : 'prendas'}`
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 5) * 60).duration(380)}>
    <Touchable accessibilityRole="button" accessibilityLabel={`${shop.name}, ${shop.city}, ${pieces}${favorite ? ', favorita' : ''}`}
      onPress={() => router.push({ pathname: '/tienda/[slug]', params: { slug: shop.slug } })}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={[styles.cover, { backgroundColor: brand.forest }]}>
        {shop.photoUrl
          ? <Image source={shop.photoUrl} style={StyleSheet.absoluteFill} contentFit="cover" transition={220} />
          : <Emblem size={84} />}
      </View>
      <View style={styles.cardBody}>
        <AppText variant="title">{shop.name}</AppText>
        <View style={styles.row}><Icon name="pin" color={colors.muted} size={18} /><AppText variant="small" muted style={styles.fill}>{shop.city}</AppText></View>
        {Boolean(shop.headline) && <AppText>{shop.headline}</AppText>}
        <View style={styles.tags}>
          {favorite && <Tag label="Favorita" tone="ok" />}
          <Tag label={pieces} />
          {shop.rating !== undefined && <Tag label={`${shop.rating} de 5`} />}
          {shop.acceptsCustom && <Tag label="A medida" tone="ok" />}
          {shop.wholesaleMin !== undefined && <Tag label="Mayoreo" />}
        </View>
      </View>
    </Touchable>
  </Animated.View>
}

let started = false

/** Quien tiene un negocio empieza en él; las tiendas quedan en su pestaña. */
export default function ShopsTab() {
  const { current } = useBusiness()
  const goToBusiness = !started && current !== undefined
  useEffect(() => { started = true }, [])
  return goToBusiness ? <Redirect href="/negocio" /> : <Shops />
}

function Shops() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const focused = useIsFocused()
  const { data, failed, refreshing, refresh, retry } = useShops()
  const [query, setQuery] = useState('')
  const { slugs = [] } = useFavorites()
  const visible = data?.filter((shop) => matchesSearch(`${shop.name} ${shop.city} ${shop.headline}`, query))
    .sort((a, b) => Number(slugs.includes(b.slug)) - Number(slugs.includes(a.slug))) ?? []

  const header = <View style={[styles.hero, { paddingTop: insets.top + space.l }]}>
    <View style={styles.heroArt}><Emblem size={210} /></View>
    <AppText variant="small" color={brand.jade} style={styles.kicker}>Xokbil Studio</AppText>
    <AppText variant="display" color={brand.sand} accessibilityRole="header">Encuentra tu guayabera</AppText>
    <AppText color="#D3DDD2">Tiendas y talleres de Yucatán, con tallas y precios.</AppText>
    <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.borderControl }]}>
      <Icon name="search" color={colors.muted} />
      <TextInput value={query} onChangeText={setQuery} placeholder="Buscar por nombre o ciudad" placeholderTextColor={colors.muted}
        accessibilityLabel="Buscar por nombre o ciudad" returnKeyType="search" autoCorrect={false}
        style={[styles.input, { color: colors.text }]} />
      {query !== '' && <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={14} onPress={() => setQuery('')}>
        <AppText variant="small" color={colors.action} style={{ fontWeight: '600' }}>Borrar</AppText>
      </Pressable>}
    </View>
  </View>

  return <>
    {focused && <StatusBar style="light" />}
    <FlatList data={visible} keyExtractor={(shop) => shop.slug} ListHeaderComponent={header}
      renderItem={({ item, index }) => <View style={styles.item}><ShopCard shop={item} index={index} favorite={slugs.includes(item.slug)} /></View>}
      contentContainerStyle={{ paddingBottom: space.xl }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} colors={[brand.forest]} progressViewOffset={insets.top} />}
      ListEmptyComponent={data
        ? <Message title={data.length ? 'Ninguna tienda coincide' : 'Todavía no hay tiendas'}
          detail={data.length ? 'Prueba con otro nombre o ciudad.' : 'Cuando un negocio publique su catálogo, aparecerá aquí.'}
          action={data.length ? { label: 'Ver todas', onPress: () => setQuery('') } : undefined} />
        : failed
          ? <Message title="Sin conexión" detail="No pudimos cargar las tiendas. Revisa tu internet." action={{ label: 'Reintentar', onPress: () => void retry() }} />
          : <View style={styles.item} accessibilityLabel="Cargando tiendas">{[0, 1].map((key) => <Skeleton key={key} style={styles.loading} />)}</View>} />
    {/* La hora y la batería se siguen leyendo al bajar. */}
    <View pointerEvents="none" style={[styles.top, { height: insets.top }]} />
  </>
}

const styles = StyleSheet.create({
  top: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: brand.forest },
  hero: { backgroundColor: brand.forest, paddingHorizontal: space.l, paddingBottom: space.xl, gap: space.xs, borderBottomLeftRadius: radius.l, borderBottomRightRadius: radius.l, overflow: 'hidden', marginBottom: space.s },
  heroArt: { position: 'absolute', right: -70, top: 10, opacity: 0.16 },
  kicker: { fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.s, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.m, marginTop: space.l },
  input: { flex: 1, minHeight: 50, fontSize: 16, paddingVertical: 0 },
  item: { paddingHorizontal: space.l, paddingTop: space.m },
  card: { borderRadius: radius.m, borderWidth: 1, overflow: 'hidden' },
  cover: { height: 124, alignItems: 'center', justifyContent: 'center' },
  cardBody: { padding: space.l, gap: space.s },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fill: { flex: 1 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  loading: { height: 290, marginBottom: space.m },
})
