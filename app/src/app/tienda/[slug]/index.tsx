import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { groupCatalog, type CatalogModel, type PublicShop } from '../../../../../front/src/domain/shops'
import { useFavorites } from '../../../lib/client'
import { useSession } from '../../../lib/session'
import { openWhatsApp, priceRange, useShop } from '../../../lib/shops'
import { Icon, type IconName } from '../../../ui/Icon'
import { AppText, Button, Chip, Message, Skeleton, Tag, Touchable } from '../../../ui/kit'
import { ProductPicture } from '../../../ui/ProductPicture'
import { radius, space, useTheme } from '../../../ui/theme'

function Fact({ icon, text }: { icon: IconName; text: string }) {
  const { colors } = useTheme()
  return <View style={styles.fact}><Icon name={icon} color={colors.action} size={20} /><AppText style={styles.fill}>{text}</AppText></View>
}

function FavoriteButton({ slug }: { slug: string }) {
  const { colors } = useTheme()
  const userId = useSession()
  const { slugs, set } = useFavorites()
  const active = slugs?.includes(slug) ?? false
  return <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} accessibilityLabel={active ? 'Quitar de favoritas' : 'Guardar en favoritas'}
    hitSlop={6} style={styles.heart} disabled={Boolean(userId) && !slugs}
    onPress={() => userId ? void set(slug, !active) : router.push({ pathname: '/entrar', params: { volver: `/tienda/${slug}` } })}>
    <Icon name="heart" size={26} filled={active} color={active ? colors.error : colors.text} />
  </Pressable>
}

function ShopInfo({ shop }: { shop: PublicShop }) {
  const phone = shop.whatsapp
  return <View style={styles.info}>
    <AppText variant="small" muted>{shop.kind === 'maker' ? 'Taller que confecciona' : 'Tienda de guayaberas'}</AppText>
    <AppText variant="display" accessibilityRole="header">{shop.name}</AppText>
    {Boolean(shop.headline) && <AppText muted>{shop.headline}</AppText>}
    <View style={styles.facts}>
      <Fact icon="pin" text={[shop.address, shop.city].filter(Boolean).join(', ')} />
      {Boolean(shop.hours) && <Fact icon="calendar" text={shop.hours} />}
      {shop.rating !== undefined && <Fact icon="star" text={`${shop.rating} de 5 (${shop.ratingCount} ${shop.ratingCount === 1 ? 'opinión' : 'opiniones'})`} />}
    </View>
    {shop.acceptsCustom && <Button label="Diseñar a mi medida" icon="stitch" onPress={() => router.push({ pathname: '/tienda/[slug]/disenar', params: { slug: shop.slug } })} />}
    {shop.wholesaleMin !== undefined && <Button kind="secondary" label={`Mayoreo desde ${shop.wholesaleMin} piezas`} icon="box"
      onPress={() => router.push({ pathname: '/tienda/[slug]/mayoreo', params: { slug: shop.slug } })} />}
    {phone && <Button kind={shop.acceptsCustom ? 'secondary' : 'primary'} label="Escribir por WhatsApp" icon="share" onPress={() => void openWhatsApp(phone,
      `Hola, ${shop.name}. Vi su catálogo en Xokbil Studio y quiero hacer una pregunta.`)} />}
  </View>
}

function ModelCard({ model, slug, width, index }: { model: CatalogModel; slug: string; width: number; index: number }) {
  const { colors } = useTheme()
  const values = [...new Set(model.sizes.map((entry) => entry.size))]
  const sizes = `${values.length === 1 ? 'Talla' : 'Tallas'} ${values.join(', ')}`
  return <Animated.View entering={FadeInDown.delay(Math.min(index, 7) * 45).duration(360)} style={{ width }}>
    <Touchable accessibilityRole="button" accessibilityLabel={`${model.name}, ${priceRange(model)}, ${sizes}${model.available ? '' : ', agotada'}`}
      onPress={() => router.push({ pathname: '/tienda/[slug]/prenda', params: { slug, modelo: model.key } })}
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <View style={{ height: width * 1.12 }}><ProductPicture product={model.cover} /></View>
      <View style={styles.cardBody}>
        <AppText variant="strong" numberOfLines={2}>{model.name}</AppText>
        <AppText variant="small" muted numberOfLines={1}>{sizes}</AppText>
        <AppText variant="strong" color={colors.action}>{priceRange(model)}</AppText>
        {!model.available && <View style={styles.start}><Tag label="Agotada" tone="out" /></View>}
      </View>
    </Touchable>
  </Animated.View>
}

export default function ShopScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { width } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const { data: shop, failed, refreshing, refresh, retry } = useShop(slug)
  const [size, setSize] = useState('')
  const models = useMemo(() => groupCatalog(shop?.products ?? []), [shop])
  const sizes = useMemo(() => [...new Set(models.flatMap((model) => model.sizes.map((entry) => entry.size)))]
    .sort((a, b) => Number(a) - Number(b)), [models])
  const visible = models.filter((model) => !size || model.sizes.some((entry) => entry.size === size && entry.available))
  const columns = width >= 700 ? 3 : 2
  const cardWidth = (width - space.l * 2 - space.m * (columns - 1)) / columns

  if (shop === undefined) return failed
    ? <Message title="Sin conexión" detail="No pudimos cargar la tienda. Revisa tu internet." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <View style={styles.info} accessibilityLabel="Cargando tienda">
      <Skeleton style={{ height: 36, width: '70%' }} /><Skeleton style={{ height: 90 }} /><Skeleton style={{ height: 260 }} />
    </View>
  if (shop === null) return <Message title="Tienda no disponible" detail="No existe o no tiene su catálogo publicado."
    action={{ label: 'Ver todas las tiendas', onPress: () => router.dismissTo('/') }} />

  return <>
    <Stack.Screen options={{ headerRight: () => <FavoriteButton slug={slug} /> }} />
    <FlatList key={columns} data={visible} numColumns={columns} keyExtractor={(model) => model.key}
      columnWrapperStyle={styles.columns} contentContainerStyle={{ gap: space.m, paddingBottom: insets.bottom + space.xl }}
      showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} />}
      renderItem={({ item, index }) => <ModelCard model={item} slug={slug} width={cardWidth} index={index} />}
      ListHeaderComponent={<>
        <ShopInfo shop={shop} />
        {sizes.length > 1 && <View style={styles.filter}>
          <AppText variant="strong" style={styles.filterLabel}>Disponible en talla</AppText>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label="Todas" selected={size === ''} onPress={() => setSize('')} />
            {sizes.map((value) => <Chip key={value} label={value} selected={size === value} onPress={() => setSize(value)} />)}
          </ScrollView>
        </View>}
      </>}
      ListEmptyComponent={<Message title={models.length ? 'Nada en esa talla' : 'Aún no hay prendas'}
        detail={models.length ? 'Prueba con otra talla.' : 'Esta tienda todavía no publica prendas.'}
        action={models.length ? { label: 'Ver todas', onPress: () => setSize('') } : undefined} />} />
  </>
}

const styles = StyleSheet.create({
  info: { padding: space.l, paddingTop: space.xs, gap: space.m },
  heart: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  facts: { gap: space.s },
  fact: { flexDirection: 'row', gap: space.s },
  fill: { flex: 1 },
  start: { alignItems: 'flex-start' },
  columns: { gap: space.m, paddingHorizontal: space.l },
  card: { borderRadius: radius.m, borderWidth: 1, overflow: 'hidden' },
  cardBody: { padding: space.m, gap: space.xs },
  filter: { gap: space.s, paddingBottom: space.xs },
  filterLabel: { paddingHorizontal: space.l },
  chips: { gap: space.s, paddingHorizontal: space.l },
})
