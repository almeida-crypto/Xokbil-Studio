import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { groupCatalog, type CatalogModel, type PublicShop } from '../../../../../front/src/domain/shops'
import { prepare } from '../../../lib/outbox'
import { openWhatsApp, price, useShop } from '../../../lib/shops'
import { newId } from '../../../lib/webCrypto'
import { Stepper } from '../../../ui/form'
import { AppText, Button, Chip, Message, Skeleton, Tag } from '../../../ui/kit'
import { ProductPicture } from '../../../ui/ProductPicture'
import { radius, space, useTheme } from '../../../ui/theme'

function Detail({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme()
  return <View style={[styles.detail, { borderTopColor: colors.border }]}>
    <AppText muted style={styles.detailLabel}>{label}</AppText><AppText style={styles.fill}>{value}</AppText>
  </View>
}

function ModelView({ model, shop }: { model: CatalogModel; shop: PublicShop }) {
  const { colors } = useTheme()
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [productId, setProductId] = useState((model.sizes.find((entry) => entry.available) ?? model.sizes[0]).productId)
  const chosen = model.sizes.find((entry) => entry.productId === productId) ?? model.sizes[0]
  const [quantity, setQuantity] = useState(1)
  const [requestId, setRequestId] = useState(newId)
  const { cover } = model
  const canReserve = shop.acceptsReserve && chosen.available
  const phone = shop.whatsapp
  const embroidery = [cover.designName, cover.embroideryNote].filter(Boolean).join(' · ')

  function choose(id: string) {
    setProductId(id)
    void Haptics.selectionAsync()
  }

  function reserve() {
    prepare({
      id: requestId, slug: shop.slug, shopName: shop.name, title: 'Apartar prenda', canSave: false, name: '', note: '',
      content: { kind: 'reserve', itemId: chosen.productId, quantity },
      summary: `${model.name}, talla ${chosen.size}, ${quantity} ${quantity === 1 ? 'pieza' : 'piezas'}, ${price(chosen.unitPriceCents * quantity)}.`,
      onDone: () => setRequestId(newId()),
    })
    router.push('/enviar')
  }

  return <View style={styles.fill}>
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Animated.View entering={ZoomIn.duration(320).withInitialValues({ transform: [{ scale: 0.94 }] })}
        style={[styles.picture, { height: Math.min(height * 0.46, 460) }]}>
        <ProductPicture product={cover} label={model.name} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(80).duration(360)} style={styles.body}>
        <AppText variant="display" accessibilityRole="header">{model.name}</AppText>
        <View style={styles.priceRow} accessibilityLiveRegion="polite">
          <AppText variant="title" color={colors.action}>{price(chosen.unitPriceCents)}</AppText>
          <Tag label={chosen.available ? 'Disponible' : 'Agotada en esta talla'} tone={chosen.available ? 'ok' : 'out'} />
        </View>
        <AppText variant="strong">Talla</AppText>
        <View style={styles.sizes}>
          {model.sizes.map((entry) => <Chip key={entry.productId} label={entry.size} soldOut={!entry.available}
            selected={entry.productId === chosen.productId} onPress={() => choose(entry.productId)} />)}
        </View>
        {canReserve && <View style={styles.quantity}><AppText variant="strong" style={styles.fill}>Piezas</AppText>
          <Stepper label="Piezas" value={quantity} min={1} max={20} onChange={setQuantity} /></View>}
        {Boolean(cover.description) && <AppText>{cover.description}</AppText>}
        <View>
          <Detail label="Prenda" value={cover.garment} />
          <Detail label="Tela" value={cover.fabricName} />
          <Detail label="Cuello" value={cover.collar} />
          <Detail label="Manga" value={cover.sleeve} />
          {embroidery !== '' && <Detail label="Bordado" value={embroidery} />}
        </View>
      </Animated.View>
    </ScrollView>
    <View style={[styles.bar, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      {canReserve && <Button label="Apartar" icon="tag" onPress={reserve} />}
      {phone
        ? <Button kind={canReserve ? 'secondary' : 'primary'} label="Preguntar por WhatsApp" icon="share" onPress={() => void openWhatsApp(phone,
          `Hola, vi en su catálogo «${model.name}» (${chosen.code}), talla ${chosen.size}, a ${price(chosen.unitPriceCents)}. ¿La tienen disponible?`)} />
        : <AppText muted style={styles.center}>Esta tienda atiende en su local{shop.address ? `: ${shop.address}` : ''}.</AppText>}
    </View>
  </View>
}

export default function ModelScreen() {
  const { slug, modelo } = useLocalSearchParams<{ slug: string; modelo: string }>()
  const { data: shop, failed, retry } = useShop(slug)
  const model = useMemo(() => groupCatalog(shop?.products ?? []).find((entry) => entry.key === modelo), [shop, modelo])
  if (shop && model) return <ModelView key={model.key} model={model} shop={shop} />
  if (shop === undefined && !failed) return <View style={styles.body}><Skeleton style={{ height: 320 }} /><Skeleton style={{ height: 40 }} /></View>
  return failed && !shop
    ? <Message title="Sin conexión" detail="No pudimos cargar la prenda." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Message title="Prenda no disponible" detail="La tienda ya no la tiene publicada." action={{ label: 'Volver', onPress: () => router.back() }} />
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingBottom: space.xl },
  picture: { marginHorizontal: space.l, borderRadius: radius.l, overflow: 'hidden' },
  body: { padding: space.l, gap: space.m },
  priceRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.m },
  sizes: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  detail: { flexDirection: 'row', gap: space.m, paddingVertical: space.m, borderTopWidth: StyleSheet.hairlineWidth },
  detailLabel: { width: 84 },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
  center: { textAlign: 'center' },
  quantity: { flexDirection: 'row', alignItems: 'center' },
})
