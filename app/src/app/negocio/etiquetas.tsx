import * as Print from 'expo-print'
import { router, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { FlatList, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SvgXml } from 'react-native-svg'
import { code128Svg } from '../../../../front/src/domain/barcode'
import type { FinishedGarment } from '../../../../front/src/domain/finishedGarments'
import { labelPages, labelsHtml, maxLabelCopies, type LabelPaper } from '../../../../front/src/domain/labels'
import { matchesSearch } from '../../../../front/src/lib/format'
import { price } from '../../lib/shops'
import { useAction } from '../../lib/useAction'
import { Loading, useGarments, withWorkshop } from '../../lib/workshop'
import { garmentPicture, Row } from '../../ui/business'
import { Actions, Card, Choices, Notice, SearchBox, Stepper } from '../../ui/form'
import { AppText, Button, Message } from '../../ui/kit'
import { Appear } from '../../ui/motion'
import { ProductPicture } from '../../ui/ProductPicture'
import { radius, space, useTheme } from '../../ui/theme'

/** Así sale la etiqueta: negro sobre blanco en los dos temas. */
function LabelPreview({ item }: { item: FinishedGarment }) {
  const svg = useMemo(() => {
    try { return code128Svg(item.code) } catch { return undefined }
  }, [item.code])
  return <View accessible accessibilityLabel={`Etiqueta de ${item.code}, ${item.garment}, talla ${item.size}, ${price(item.unitPriceCents)}`} style={styles.label}>
    {svg ? <SvgXml xml={svg} width="92%" height={56} preserveAspectRatio="none" /> : <AppText variant="small" color="#96372E">Este código no se puede imprimir.</AppText>}
    <AppText variant="small" color="#000" style={styles.code}>{item.code}</AppText>
    <AppText variant="small" color="#000" numberOfLines={1}>{item.garment} · T. {item.size}</AppText>
    <AppText variant="title" color="#000">{price(item.unitPriceCents)}</AppText>
  </View>
}

function LabelsScreen() {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { prenda } = useLocalSearchParams<{ prenda?: string }>()
  const { data, failed, retry } = useGarments()
  const [copies, setCopies] = useState<ReadonlyMap<string, number>>(() => new Map(prenda ? [[prenda, 1]] : []))
  const [paper, setPaper] = useState<LabelPaper>('rollo')
  const [query, setQuery] = useState('')
  const { pending, error, run } = useAction()
  if (!data) return <Loading failed={failed} retry={retry} />
  if (!data.length) return <Message picture="etiqueta" title="Aún no hay prendas" detail="Agrega prendas en Inventario para imprimir sus etiquetas." action={{ label: 'Ir a Inventario', onPress: () => router.push('/negocio/inventario') }} />

  const set = (id: string, count: number) => setCopies((current) => {
    const next = new Map(current)
    if (count > 0) next.set(id, count)
    else next.delete(id)
    return next
  })
  const chosen = data.flatMap((item) => copies.get(item.id) ? [{ item, copies: copies.get(item.id) ?? 0 }] : [])
  const total = chosen.reduce((sum, row) => sum + row.copies, 0)
  const rows = data.filter((item) => matchesSearch(`${item.code} ${item.title ?? ''} ${item.garment} ${item.size}`, query))
    .sort((a, b) => Number(b.id === prenda) - Number(a.id === prenda))

  const print = () => run('imprimir', async () => {
    const { uri } = await Print.printToFileAsync({ html: labelsHtml(chosen, paper), ...labelPages[paper] })
    await Print.printAsync({ uri })
  }, 'No pudimos preparar las etiquetas. Revisa que el código solo tenga letras sin acento, números o guiones.')

  return <View style={styles.fill}>
    <FlatList data={rows} keyExtractor={(item) => item.id} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" extraData={copies}
      ListHeaderComponent={<View style={styles.header}>
        <Card title="Etiquetas de 50 × 30 mm" picture="etiqueta">
          {chosen[0] ? <LabelPreview item={chosen[0].item} /> : <AppText muted>Elige cuántas etiquetas quieres de cada prenda. Las lee el escáner de Nueva venta.</AppText>}
          <Choices label="Papel" value={paper} onChange={setPaper} options={[{ value: 'rollo', label: 'Rollo de etiquetas' }, { value: 'carta', label: 'Hoja carta' }]} />
          <Actions>
            <View style={styles.half}><Button kind="secondary" label="Según existencia" onPress={() => setCopies(new Map(data.filter(({ stock }) => stock > 0).map(({ id, stock }) => [id, Math.min(maxLabelCopies, stock)])))} /></View>
            <View style={styles.half}><Button kind="secondary" label="Limpiar" disabled={!total} onPress={() => setCopies(new Map())} /></View>
          </Actions>
        </Card>
        <SearchBox label="Buscar código, prenda o talla" value={query} onChange={setQuery} />
      </View>}
      renderItem={({ item, index }) => <Appear index={index}>
        <Row picture={<ProductPicture product={garmentPicture(item)} />}>
          <AppText variant="strong" numberOfLines={2}>{item.title ?? item.garment}</AppText>
          <AppText variant="small" muted>{item.code} · Talla {item.size} · {item.stock} en existencia</AppText>
          <Stepper label={`Etiquetas de ${item.code}`} value={copies.get(item.id) ?? 0} max={maxLabelCopies} onChange={(count) => set(item.id, count)} />
        </Row>
      </Appear>}
      ListEmptyComponent={<Message title="Ninguna prenda coincide" detail="Prueba con otra búsqueda." />} />
    <View style={[styles.bar, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <Notice text={error} />
      <Button icon="print" disabled={!total} busy={pending !== ''} onPress={() => void print()}
        label={pending ? 'Preparando…' : total ? `Imprimir ${total} ${total === 1 ? 'etiqueta' : 'etiquetas'}` : 'Elige al menos una'} />
    </View>
  </View>
}
export default withWorkshop(LabelsScreen)

const styles = StyleSheet.create({
  fill: { flex: 1 },
  half: { flexGrow: 1, minWidth: 130 },
  header: { gap: space.m },
  list: { gap: space.m, padding: space.l, paddingBottom: space.xxl },
  label: { alignSelf: 'center', width: 250, minHeight: 150, borderRadius: radius.s, borderWidth: 1, borderColor: '#728379', backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', padding: space.s },
  code: { fontWeight: '700', letterSpacing: 1 },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
})
