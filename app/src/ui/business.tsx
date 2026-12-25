import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { finishedStockBadge, type FinishedGarment } from '../../../front/src/domain/finishedGarments'
import type { Order } from '../../../front/src/domain/orders'
import { money } from '../../../front/src/lib/format'
import { AppText, Tag, Touchable } from './kit'
import { ProductPicture } from './ProductPicture'
import { radius, space, stageColors, useTheme } from './theme'

export function StageTag({ stage }: { stage: string }) {
  const { colors } = useTheme()
  const [background, color] = stageColors(colors, stage)
  return <View style={[styles.tag, { backgroundColor: background }]}><AppText variant="small" color={color} style={styles.bold}>{stage}</AppText></View>
}

export function Row({ label, onPress, picture, children }: { label: string; onPress?: () => void; picture?: ReactNode; children: ReactNode }) {
  const { colors } = useTheme()
  const look = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]
  const content = <>{picture && <View style={styles.picture}>{picture}</View>}<View style={styles.body}>{children}</View></>
  return onPress ? <Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={look}>{content}</Touchable>
    : <View accessible accessibilityLabel={label} style={look}>{content}</View>
}

export function OrderRow({ order, canSell }: { order: Order; canSell: boolean }) {
  const balance = canSell && order.balance > 0 ? `Debe ${money.format(order.balance)}` : ''
  return <Row label={[order.id, canSell && order.customer, order.garment, order.stage, balance].filter(Boolean).join(', ')}
    onPress={() => router.push({ pathname: '/negocio/pedido/[folio]', params: { folio: order.id } })}>
    <AppText variant="strong">{canSell ? order.customer : order.garment}</AppText>
    <AppText variant="small" muted>{[order.id, canSell && order.garment, order.specs].filter(Boolean).join(' · ')}</AppText>
    <View style={styles.tags}><StageTag stage={order.stage} />{balance !== '' && <Tag label={balance} tone="wait" />}</View>
  </Row>
}

export const garmentPicture = (item: FinishedGarment) => ({ ...item, colorHex: item.fabricColorHex })

export function GarmentRow({ item, onPress, action }: { item: FinishedGarment; onPress?: () => void; action?: ReactNode }) {
  const badge = finishedStockBadge(item.stock)
  const name = item.title ?? item.garment
  const pieces = `${item.stock} ${item.stock === 1 ? 'pieza' : 'piezas'}`
  return <View style={styles.garment}>
    <Row label={`${name}, ${item.code}, talla ${item.size}, ${pieces}`} onPress={onPress} picture={<ProductPicture product={garmentPicture(item)} />}>
      <AppText variant="strong" numberOfLines={2}>{name}</AppText>
      <AppText variant="small" muted>{item.code} · Talla {item.size} · {item.fabricName}</AppText>
      <View style={styles.tags}>
        <AppText variant="strong">{money.format(item.unitPriceCents / 100)}</AppText>
        <Tag label={badge === 'Agotada' ? 'Agotada' : pieces} tone={badge === 'Agotada' ? 'out' : badge ? 'wait' : 'plain'} />
      </View>
      {action}
    </Row>
  </View>
}

const styles = StyleSheet.create({
  tag: { borderRadius: radius.s, paddingHorizontal: 10, paddingVertical: 4 },
  bold: { fontWeight: '600' },
  row: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  picture: { width: 84, minHeight: 104 },
  body: { flex: 1, padding: space.m, gap: space.xs },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, marginTop: 2 },
  garment: { gap: space.s },
})
