import { router } from 'expo-router'
import { useMemo, type ReactNode } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { finishedStockBadge, type FinishedGarment } from '../../../front/src/domain/finishedGarments'
import { stages, type Customer, type Order } from '../../../front/src/domain/orders'
import { money } from '../../../front/src/lib/format'
import { sheetDrawing, type Tones } from '../lib/workshop'
import { AppText, Tag, Touchable } from './kit'
import { Counter } from './motion'
import { Picture } from './Picture'
import { stagePictures } from './pictures'
import { DraftPicture, ProductPicture } from './ProductPicture'
import { radius, space, stageColors, useTheme } from './theme'

export function StageTag({ stage }: { stage: string }) {
  const { colors } = useTheme()
  const [background, color] = stageColors(colors, stage)
  return <View style={[styles.stage, { backgroundColor: background }]}><Picture name={stagePictures[stage] ?? 'espera'} size={20} /><AppText variant="small" color={color} style={styles.bold}>{stage}</AppText></View>
}

/** Tarjeta de una lista. Sin `label`, el lector de pantalla recorre lo que lleva dentro. */
export function Row({ label, onPress, picture, children }: { label?: string; onPress?: () => void; picture?: ReactNode; children: ReactNode }) {
  const { colors } = useTheme()
  const look = [styles.row, { backgroundColor: colors.surface, borderColor: colors.border }]
  const content = <>{picture && <View style={styles.picture}>{picture}</View>}<View style={styles.body}>{children}</View></>
  return onPress ? <Touchable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={look}>{content}</Touchable>
    : <View accessible={label !== undefined} accessibilityLabel={label} style={look}>{content}</View>
}

/** Avance del pedido: una marca por etapa, de Pendiente a Entregado. */
function StageDots({ stage }: { stage: Order['stage'] }) {
  const { colors } = useTheme()
  const current = stages.indexOf(stage)
  return <View style={styles.dots} importantForAccessibility="no-hide-descendants">
    {stages.map((item, index) => <View key={item} style={[styles.dot, { backgroundColor: index <= current ? colors.action : colors.border }]} />)}
  </View>
}

export function OrderRow({ order, canSell, tones }: { order: Order; canSell: boolean; tones?: Tones }) {
  const drawing = useMemo(() => order.sheet && sheetDrawing(order.sheet, tones), [order.sheet, tones])
  const balance = canSell && order.balance > 0 ? `Debe ${money.format(order.balance)}` : ''
  return <Row label={[order.id, canSell && order.customer, order.garment, order.stage, balance].filter(Boolean).join(', ')}
    picture={drawing && <DraftPicture draft={drawing.draft} snapshot={drawing.snapshot} />}
    onPress={() => router.push({ pathname: '/negocio/pedido/[folio]', params: { folio: order.id } })}>
    <AppText variant="strong">{canSell ? order.customer : order.garment}</AppText>
    <AppText variant="small" muted>{[order.id, canSell && order.garment, order.specs].filter(Boolean).join(' · ')}</AppText>
    <View style={styles.tags}><StageTag stage={order.stage} />{balance !== '' && <Tag label={balance} tone="wait" />}</View>
    <StageDots stage={order.stage} />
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

/** Etapas del taller con su dibujo y cuántos pedidos hay en cada una. */
export function StageStrip({ counts, value, onPress }: { counts: readonly { stage: string; count: number }[]; value?: string; onPress: (stage: string) => void }) {
  const { colors } = useTheme()
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
    {counts.map(({ stage, count }) => {
      const [background, color] = stageColors(colors, stage)
      const selected = value === stage
      return <Touchable key={stage} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={`${stage}: ${count} ${count === 1 ? 'pedido' : 'pedidos'}`}
        onPress={() => onPress(stage)} style={[styles.stageTile, { backgroundColor: background, borderColor: selected ? color : 'transparent' }]}>
        <Picture name={stagePictures[stage] ?? 'espera'} size={44} />
        <Counter value={count} variant="title" color={color} />
        <AppText variant="small" color={color} numberOfLines={2} style={styles.stageName}>{stage}</AppText>
      </Touchable>
    })}
  </ScrollView>
}

const palette = ['readyBg', 'cuttingBg', 'embroideryBg', 'assemblyBg', 'pendingBg'] as const
const inks = ['readyText', 'cuttingText', 'embroideryText', 'assemblyText', 'pendingText'] as const
/** Iniciales del cliente, siempre con el mismo color para reconocerlo en la lista. */
export function Avatar({ name, size = 48 }: { name: string; size?: number }) {
  const { colors } = useTheme()
  const words = name.trim().split(/\s+/)
  const initials = ((words[0]?.[0] ?? '') + (words[1]?.[0] ?? '')).toLocaleUpperCase('es-MX')
  const index = [...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % palette.length
  return <View importantForAccessibility="no-hide-descendants" style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors[palette[index]], alignItems: 'center', justifyContent: 'center' }}>
    <AppText variant="strong" color={colors[inks[index]]} style={{ fontSize: size * 0.36, lineHeight: size * 0.46, fontWeight: '700' }}>{initials}</AppText>
  </View>
}

export function CustomerRow({ customer, owedCents, onPress }: { customer: Customer; owedCents: number; onPress: () => void }) {
  const owed = owedCents > 0 ? `Debe ${money.format(owedCents / 100)}` : ''
  return <Row label={[customer.name, customer.phone || 'sin teléfono', owed].filter(Boolean).join(', ')} onPress={onPress}>
    <View style={styles.customer}>
      <Avatar name={customer.name} />
      <View style={styles.fill}><AppText variant="strong">{customer.name}</AppText><AppText variant="small" muted>{[customer.phone || 'Sin teléfono', customer.usualSize && `Talla ${customer.usualSize}`].filter(Boolean).join(' · ')}</AppText></View>
      {owed !== '' && <Tag label={owed} tone="wait" />}
    </View>
  </Row>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  customer: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  strip: { gap: space.s, paddingHorizontal: space.l },
  stageTile: { width: 104, minHeight: 136, borderRadius: radius.m, borderWidth: 2, padding: space.s, alignItems: 'center', justifyContent: 'center', gap: 2 },
  stageName: { textAlign: 'center', fontWeight: '600', lineHeight: 18 },
  dots: { flexDirection: 'row', gap: space.xs, marginTop: space.xs },
  dot: { flex: 1, height: 5, borderRadius: 3 },
  stage: { borderRadius: radius.s, paddingLeft: 6, paddingRight: 10, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 6 },
  bold: { fontWeight: '600' },
  row: { flexDirection: 'row', borderWidth: 1, borderRadius: radius.m, overflow: 'hidden' },
  picture: { width: 92, minHeight: 112 },
  body: { flex: 1, padding: space.m, gap: space.xs },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s, marginTop: 2 },
  garment: { gap: space.s },
})
