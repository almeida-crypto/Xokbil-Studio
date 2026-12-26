import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { wholesaleSummary } from '../../../../../front/src/domain/clients'
import { groupCatalog } from '../../../../../front/src/domain/shops'
import { prepare } from '../../../lib/outbox'
import { price, useShop } from '../../../lib/shops'
import { newId } from '../../../lib/webCrypto'
import { Card, Page, Stepper } from '../../../ui/form'
import { AppText, Button, Message, Skeleton } from '../../../ui/kit'
import { ProductPicture } from '../../../ui/ProductPicture'
import { radius, space } from '../../../ui/theme'

/** Pedido de mayoreo: piezas por modelo y talla, con un mínimo en total. */
export default function WholesaleScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const { data: shop, failed, retry } = useShop(slug)
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [id, setId] = useState(newId)
  const models = useMemo(() => groupCatalog(shop?.products ?? []), [shop])
  const prices = useMemo(() => Object.fromEntries((shop?.products ?? []).map((product) => [product.id, product.unitPriceCents])), [shop])

  if (shop === undefined) return failed
    ? <Message title="Sin conexión" detail="No pudimos cargar las prendas." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 60 }} /><Skeleton style={{ height: 220 }} /></Page>
  if (!shop?.wholesaleMin || !models.length) return <Message title="Mayoreo no disponible" detail="Esta tienda no vende por mayoreo por ahora."
    action={{ label: 'Volver', onPress: () => router.back() }} />

  const summary = wholesaleSummary(quantities, prices, shop.wholesaleMin)
  const tooMany = summary.pieces > 500

  function send(shopName: string) {
    prepare({
      id, slug, shopName, title: 'Pedido de mayoreo', canSave: false, name: '', note: '', content: { kind: 'wholesale', lines: summary.lines },
      summary: `${summary.pieces} piezas, ${price(summary.listCents)} a precio de lista.`,
      onDone: () => { setId(newId()); setQuantities({}) },
    })
    router.push('/enviar')
  }

  return <Page footer={<>
    <AppText variant="strong" accessibilityLiveRegion="polite">{summary.pieces} {summary.pieces === 1 ? 'pieza' : 'piezas'} · {tooMany ? 'Cada pedido admite hasta 500.'
      : summary.missing > 0 ? `faltan ${summary.missing} para el mínimo` : `${price(summary.listCents)} a precio de lista`}</AppText>
    <Button label="Pedir precio" disabled={summary.missing > 0 || tooMany} onPress={() => send(shop.name)} />
  </>}>
    <AppText>Desde {shop.wholesaleMin} piezas en total, combinando modelos y tallas. {shop.name} te confirma el precio de mayoreo y la fecha.</AppText>
    {models.map((model) => <Card key={model.key}>
      <View style={styles.model}>
        <View style={styles.photo}><ProductPicture product={model.cover} /></View>
        <View style={styles.fill}><AppText variant="strong">{model.name}</AppText><AppText variant="small" muted>De lista, desde {price(model.fromCents)}</AppText></View>
      </View>
      {model.sizes.map((entry) => <View key={entry.productId} style={styles.size}>
        <AppText style={styles.fill}>Talla {entry.size}</AppText>
        <Stepper label={`${model.name}, talla ${entry.size}`} value={quantities[entry.productId] ?? 0}
          onChange={(value) => setQuantities((current) => ({ ...current, [entry.productId]: value }))} />
      </View>)}
    </Card>)}
  </Page>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  model: { flexDirection: 'row', gap: space.m, alignItems: 'center' },
  photo: { width: 72, height: 80, borderRadius: radius.s, overflow: 'hidden' },
  size: { flexDirection: 'row', alignItems: 'center', gap: space.m },
})
