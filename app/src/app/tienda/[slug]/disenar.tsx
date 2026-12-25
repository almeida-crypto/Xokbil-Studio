import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useMemo, useState } from 'react'
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadShopMaterials } from '../../../../../apis/clients'
import { pleatOptions, simpleEmbroidery, withEmbroidery, type SimpleEmbroidery } from '../../../../../front/src/domain/clients'
import {
  blankDraft, collars, embroideryZoneLabels, embroideryZones, garments, maxGarmentEmbroideries, pockets, sizes, sleeves, validateStep,
  type Draft, type EmbroideryZone, type OrderCatalog,
} from '../../../../../front/src/domain/orders'
import type { PublicShop } from '../../../../../front/src/domain/shops'
import { autoRepeat, fabricTone, isBackZone, threadTone } from '../../../../../front/src/ui/garmentShape'
import { useClientRequests } from '../../../lib/client'
import { prepare } from '../../../lib/outbox'
import { useShop } from '../../../lib/shops'
import { client } from '../../../lib/supabase'
import { useRemote } from '../../../lib/useRemote'
import { newId } from '../../../lib/webCrypto'
import { Choices, Notice, plain, Segments, Stepper } from '../../../ui/form'
import { AppText, Button, Chip, Message, Skeleton } from '../../../ui/kit'
import { DraftPicture } from '../../../ui/ProductPicture'
import { radius, space, useTheme } from '../../../ui/theme'

type Start = { draft: Draft; name: string; note: string }
const tabs = [{ value: 'tela', label: 'Prenda y tela' }, { value: 'corte', label: 'Corte' }, { value: 'bordado', label: 'Bordado' }, { value: 'talla', label: 'Talla y piezas' }] as const
type Tab = (typeof tabs)[number]['value']

function Designer({ shop, catalog, requestId, start }: { shop: PublicShop; catalog: OrderCatalog; requestId?: string; start?: Start }) {
  const { colors } = useTheme()
  const { height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [draft, setDraft] = useState<Draft>(() => {
    const base = start?.draft ?? { ...blankDraft, frontPleats: '8', backPleats: '8' }
    return { ...base, designId: '', fabricId: catalog.fabrics.some(({ id }) => id === base.fabricId) ? base.fabricId : catalog.fabrics[0]?.id ?? '' }
  })
  const [choice, setChoice] = useState<SimpleEmbroidery>(() => {
    const saved = start ? simpleEmbroidery(start.draft) : undefined
    return saved && catalog.embroideries.some(({ id }) => id === saved.designId) ? saved : { designId: '', threadIds: [], zones: [] }
  })
  const [id, setId] = useState(() => requestId ?? newId())
  const [tab, setTab] = useState<Tab>('tela')
  const [back, setBack] = useState(false)
  const [error, setError] = useState('')

  const design = catalog.embroideries.find((item) => item.id === choice.designId)
  const finalDraft = useMemo(() => withEmbroidery(draft, choice, catalog, (zone, designId) =>
    autoRepeat(zone, draft, catalog.embroideries.find((item) => item.id === designId))), [draft, choice, catalog])
  const used = finalDraft.embroideries?.length ?? 0
  const update = (patch: Partial<Draft>) => { setDraft((current) => ({ ...current, ...patch })); setError('') }
  const embroiders = catalog.embroideries.length > 0 && catalog.threads.length > 0
  const pleats = pleatOptions.some(({ value }) => value === draft.frontPleats) ? draft.frontPleats : '8'

  function chooseDesign(designId: string) {
    setError('')
    setChoice((current) => ({
      designId,
      threadIds: Array.from({ length: catalog.embroideries.find((item) => item.id === designId)?.blocks ?? 0 }, (_, index) =>
        current.threadIds[index] ?? catalog.threads[index % catalog.threads.length].id),
      zones: current.zones.length ? current.zones : ['chest-left'],
    }))
  }

  function toggleZone(zone: EmbroideryZone) {
    setError('')
    setBack(isBackZone(zone))
    setChoice((current) => ({
      ...current, zones: current.zones.includes(zone) ? current.zones.filter((item) => item !== zone) : [...current.zones, zone],
    }))
  }

  function review() {
    const issue = [0, 1, 2].map((step) => validateStep(finalDraft, step, catalog)).find(Boolean)
    if (issue) return setError(issue.message)
    if (design && !used) { setTab('bordado'); return setError('Elige al menos un lugar para el bordado.') }
    setError('')
    prepare({
      id, slug: shop.slug, shopName: shop.name, title: 'Tu diseño', canSave: true, content: { kind: 'custom', draft: finalDraft },
      name: start?.name ?? '', note: start?.note ?? '',
      summary: `${draft.garment}, talla ${draft.size}, ${draft.quantity} ${draft.quantity === '1' ? 'pieza' : 'piezas'}.`,
      // Lo que sigue después de enviar es otra solicitud; un borrador guardado se sigue editando.
      onDone: (sent) => { if (sent) setId(newId()) },
    })
    router.push('/enviar')
  }

  return <View style={styles.fill}>
    <View accessible accessibilityLabel={`${draft.garment} vista de ${back ? 'espalda' : 'frente'}`} style={[styles.preview, { height: Math.min(height * 0.36, 380) }]}>
      <DraftPicture draft={finalDraft} catalog={catalog} back={back} />
    </View>
    <View style={styles.sides}>
      <Chip label="Frente" selected={!back} onPress={() => setBack(false)} />
      <Chip label="Espalda" selected={back} onPress={() => setBack(true)} />
    </View>
    <Segments value={tab} onChange={setTab} options={tabs.filter(({ value }) => value !== 'bordado' || embroiders)} />
    <ScrollView key={tab} style={styles.fill} contentContainerStyle={styles.options}>
      {tab === 'tela' && <>
        <Choices label="Prenda" options={plain(garments)} value={draft.garment as (typeof garments)[number]} onChange={(garment) => update({ garment })} />
        <Choices label="Tela" value={draft.fabricId} onChange={(fabricId) => update({ fabricId })}
          options={catalog.fabrics.map((item) => ({ value: item.id, label: item.name, color: fabricTone(item.name, item.colorHex).fill }))} />
      </>}
      {tab === 'corte' && <>
        {draft.garment !== 'Filipina' && <Choices label="Cuello" options={plain(collars)} value={draft.collar as (typeof collars)[number]} onChange={(collar) => update({ collar })} />}
        <Choices label="Manga" options={plain(sleeves)} value={draft.sleeve as (typeof sleeves)[number]} onChange={(sleeve) => update({ sleeve })} />
        <Choices label="Bolsas" options={plain(pockets)} value={draft.pockets as (typeof pockets)[number]} onChange={(value) => { update({ pockets: value }); setBack(false) }} />
        <Choices label="Alforzas (pliegues verticales)" options={pleatOptions} value={pleats as (typeof pleatOptions)[number]['value']}
          onChange={(count) => update({ frontPleats: count, backPleats: count })} />
      </>}
      {tab === 'bordado' && <>
        <Choices label="Dibujo" value={choice.designId} onChange={chooseDesign}
          options={[{ value: '', label: 'Sin bordado' }, ...catalog.embroideries.map((item) => ({ value: item.id, label: item.name }))]} />
        {design && <View style={styles.group}>
          <AppText variant="strong">Dónde va (hasta {maxGarmentEmbroideries} lugares)</AppText>
          <View style={styles.wrap}>
            {embroideryZones.filter((zone) => zone !== 'pockets' || draft.pockets !== 'Sin bolsas').map((zone) => <Chip key={zone} label={embroideryZoneLabels[zone]}
              selected={choice.zones.includes(zone)} disabled={!choice.zones.includes(zone) && used >= maxGarmentEmbroideries} onPress={() => toggleZone(zone)} />)}
          </View>
        </View>}
        {design && Array.from({ length: design.blocks ?? 1 }, (_, block) => <Choices key={block} value={choice.threadIds[block] ?? ''}
          label={(design.blocks ?? 1) > 1 ? `Color ${block + 1}` : 'Color del hilo'}
          onChange={(threadId) => setChoice((current) => ({
            ...current, threadIds: Array.from({ length: design.blocks ?? 1 }, (_item, index) => index === block ? threadId : current.threadIds[index] ?? threadId),
          }))}
          options={catalog.threads.map((item) => ({ value: item.id, label: item.name, color: threadTone(item.name, item.colorHex).fill }))} />)}
      </>}
      {tab === 'talla' && <>
        <Choices label="Talla" options={plain(sizes)} value={draft.size as (typeof sizes)[number]} onChange={(size) => update({ size })} />
        <View style={styles.group}><AppText variant="strong">Piezas</AppText>
          <Stepper label="Piezas" value={Number(draft.quantity)} min={1} onChange={(quantity) => update({ quantity: String(quantity) })} /></View>
        <AppText variant="small" muted>El dibujo es de referencia. El tono real de la tela puede variar.</AppText>
      </>}
    </ScrollView>
    <View style={[styles.bar, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <Notice text={error} />
      <Button label="Pedir precio o guardar" onPress={review} />
    </View>
  </View>
}

export default function DesignerScreen() {
  const { slug, solicitud } = useLocalSearchParams<{ slug: string; solicitud?: string }>()
  const shop = useShop(slug)
  const materials = useRemote(`materiales:${slug}`, (signal) => loadShopMaterials(client, slug, signal))
  const requests = useClientRequests()
  const saved = solicitud ? requests.data?.find(({ id, status }) => id === solicitud && status === 'draft') : undefined
  const waiting = solicitud !== undefined && requests.data === undefined
  const title = <Stack.Screen options={{ title: 'Diseña tu guayabera' }} />

  if (shop.data && materials.data?.fabrics.length && !waiting) {
    return <>{title}<Designer shop={shop.data} catalog={materials.data} requestId={saved?.id}
      start={saved?.draft && { draft: saved.draft, name: saved.designName, note: saved.clientNote }} /></>
  }
  if (shop.data === null || materials.data === null || (shop.data && materials.data)) {
    return <>{title}<Message title="Diseño no disponible" detail="Esta tienda no recibe diseños a medida por ahora." action={{ label: 'Volver', onPress: () => router.back() }} /></>
  }
  return <>{title}{shop.failed || materials.failed || (waiting && requests.failed)
    ? <Message title="Sin conexión" detail="No pudimos cargar las telas y bordados." action={{ label: 'Reintentar', onPress: () => { void shop.retry(); void materials.retry(); void requests.retry() } }} />
    : <View style={styles.options}><Skeleton style={{ height: 280 }} /><Skeleton style={{ height: 48 }} /><Skeleton style={{ height: 160 }} /></View>}</>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  preview: { marginHorizontal: space.l, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s, paddingVertical: space.s },
  options: { padding: space.l, gap: space.xl },
  group: { gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
})
