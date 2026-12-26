import { useMemo, useState, type Dispatch, type SetStateAction } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { pleatOptions, simpleEmbroidery, withEmbroidery, type SimpleEmbroidery } from '../../../front/src/domain/clients'
import {
  blankDraft, collars, embroideryZoneLabels, embroideryZones, garments, maxGarmentEmbroideries, pockets, sizes, sleeves, validateStep,
  type Draft, type EmbroideryZone, type OrderCatalog,
} from '../../../front/src/domain/orders'
import { autoRepeat, fabricTone, isBackZone, threadTone } from '../../../front/src/ui/garmentShape'
import { Choices, plain, Stepper } from './form'
import { AppText, Chip } from './kit'
import { DraftPicture } from './ProductPicture'
import { radius, space } from './theme'

const noEmbroidery: SimpleEmbroidery = { designId: '', threadIds: [], zones: [] }

/** Prenda a medida que se está armando: un solo bordado, repetido en los lugares elegidos. */
export function useDesign(catalog: OrderCatalog, start?: Draft) {
  const [draft, setDraft] = useState<Draft>(() => {
    const base = start ?? { ...blankDraft, frontPleats: '8', backPleats: '8' }
    return { ...base, designId: '', fabricId: catalog.fabrics.some(({ id }) => id === base.fabricId) ? base.fabricId : catalog.fabrics[0]?.id ?? '' }
  })
  const [choice, setChoice] = useState<SimpleEmbroidery>(() => {
    const saved = start ? simpleEmbroidery(start) : undefined
    return saved && catalog.embroideries.some(({ id }) => id === saved.designId) ? saved : noEmbroidery
  })
  const [back, setBack] = useState(false)
  const [error, setError] = useState('')
  const design = catalog.embroideries.find((item) => item.id === choice.designId)
  const finalDraft = useMemo(() => withEmbroidery(draft, choice, catalog, (zone, designId) =>
    autoRepeat(zone, draft, catalog.embroideries.find((item) => item.id === designId))), [draft, choice, catalog])
  const used = finalDraft.embroideries?.length ?? 0

  /** Primer problema de la prenda entera o de una parte: 0 prenda y tela, 1 corte, 2 bordado. */
  function issue(parts: readonly number[] = [0, 1, 2]) {
    const found = parts.map((part) => validateStep(finalDraft, part, catalog)).find(Boolean)
    if (found) return found.message
    return parts.includes(2) && design && !used ? 'Elige al menos un lugar para el bordado.' : ''
  }

  return {
    draft, finalDraft, choice, design, used, back, setBack, error, setError, issue,
    setChoice: ((value) => { setError(''); setChoice(value) }) as Dispatch<SetStateAction<SimpleEmbroidery>>,
    update: (patch: Partial<Draft>) => { setDraft((current) => ({ ...current, ...patch })); setError('') },
  }
}
export type Design = ReturnType<typeof useDesign>

export function DesignPreview({ design, catalog, share = 0.36 }: { design: Design; catalog: OrderCatalog; share?: number }) {
  const { height } = useWindowDimensions()
  const { finalDraft, back, setBack } = design
  return <>
    <View accessible accessibilityLabel={`${finalDraft.garment} vista de ${back ? 'espalda' : 'frente'}`} style={[styles.preview, { height: Math.min(height * share, 380) }]}>
      <DraftPicture draft={finalDraft} catalog={catalog} back={back} />
    </View>
    <View style={styles.sides}>
      <Chip label="Frente" selected={!back} onPress={() => setBack(false)} />
      <Chip label="Espalda" selected={back} onPress={() => setBack(true)} />
    </View>
  </>
}

export type DesignPart = 'tela' | 'corte' | 'bordado' | 'talla'

/** Opciones de una parte de la prenda. `exact` captura el número de alforzas, como lo necesita el taller. */
export function DesignOptions({ design: state, catalog, part, exact }: { design: Design; catalog: OrderCatalog; part: DesignPart; exact?: boolean }) {
  const { draft, update, choice, setChoice, design, used, setBack } = state
  const blocks = design?.blocks ?? 1

  if (part === 'tela') return <>
    <Choices label="Prenda" options={plain(garments)} value={draft.garment as (typeof garments)[number]} onChange={(garment) => update({ garment })} />
    <Choices label="Tela" value={draft.fabricId} onChange={(fabricId) => update({ fabricId })}
      options={catalog.fabrics.map((item) => ({ value: item.id, label: item.name, color: fabricTone(item.name, item.colorHex).fill }))} />
  </>
  if (part === 'corte') return <>
    {draft.garment !== 'Filipina' && <Choices label="Cuello" options={plain(collars)} value={draft.collar as (typeof collars)[number]} onChange={(collar) => update({ collar })} />}
    <Choices label="Manga" options={plain(sleeves)} value={draft.sleeve as (typeof sleeves)[number]} onChange={(sleeve) => update({ sleeve })} />
    <Choices label="Bolsas" options={plain(pockets)} value={draft.pockets as (typeof pockets)[number]} onChange={(value) => { update({ pockets: value }); setBack(false) }} />
    {exact ? <>
      <View style={styles.group}><AppText variant="strong">Alforzas por lado, al frente</AppText>
        <Stepper label="Alforzas al frente" value={Number(draft.frontPleats)} max={60} onChange={(count) => { update({ frontPleats: String(count) }); setBack(false) }} /></View>
      <View style={styles.group}><AppText variant="strong">Alforzas por lado, en la espalda</AppText>
        <Stepper label="Alforzas en la espalda" value={Number(draft.backPleats)} max={60} onChange={(count) => { update({ backPleats: String(count) }); setBack(true) }} /></View>
    </> : <Choices label="Alforzas (pliegues verticales)" options={pleatOptions} onChange={(count) => update({ frontPleats: count, backPleats: count })}
      value={(pleatOptions.find(({ value }) => value === draft.frontPleats) ?? pleatOptions[2]).value} />}
  </>
  if (part === 'bordado') return <>
    <Choices label="Dibujo" value={choice.designId} options={[{ value: '', label: 'Sin bordado' }, ...catalog.embroideries.map((item) => ({ value: item.id, label: item.name }))]}
      onChange={(designId) => setChoice((current) => ({
        designId,
        threadIds: Array.from({ length: catalog.embroideries.find((item) => item.id === designId)?.blocks ?? 0 }, (_, index) =>
          current.threadIds[index] ?? catalog.threads[index % catalog.threads.length].id),
        zones: current.zones.length ? current.zones : ['chest-left'],
      }))} />
    {design && <View style={styles.group}>
      <AppText variant="strong">Dónde va (hasta {maxGarmentEmbroideries} lugares)</AppText>
      <View style={styles.wrap}>
        {embroideryZones.filter((zone) => zone !== 'pockets' || draft.pockets !== 'Sin bolsas').map((zone: EmbroideryZone) => <Chip key={zone} label={embroideryZoneLabels[zone]}
          selected={choice.zones.includes(zone)} disabled={!choice.zones.includes(zone) && used >= maxGarmentEmbroideries}
          onPress={() => {
            setBack(isBackZone(zone))
            setChoice((current) => ({ ...current, zones: current.zones.includes(zone) ? current.zones.filter((item) => item !== zone) : [...current.zones, zone] }))
          }} />)}
      </View>
    </View>}
    {design && Array.from({ length: blocks }, (_, block) => <Choices key={block} value={choice.threadIds[block] ?? ''}
      label={blocks > 1 ? `Color ${block + 1}` : 'Color del hilo'}
      onChange={(threadId) => setChoice((current) => ({
        ...current, threadIds: Array.from({ length: blocks }, (_item, index) => index === block ? threadId : current.threadIds[index] ?? threadId),
      }))}
      options={catalog.threads.map((item) => ({ value: item.id, label: item.name, color: threadTone(item.name, item.colorHex).fill }))} />)}
  </>
  return <>
    <Choices label="Talla" options={plain(sizes)} value={draft.size as (typeof sizes)[number]} onChange={(size) => update({ size })} />
    <View style={styles.group}><AppText variant="strong">Piezas</AppText>
      <Stepper label="Piezas" value={Number(draft.quantity)} min={1} onChange={(quantity) => update({ quantity: String(quantity) })} /></View>
  </>
}

const styles = StyleSheet.create({
  preview: { marginHorizontal: space.l, borderRadius: radius.l, overflow: 'hidden' },
  sides: { flexDirection: 'row', justifyContent: 'center', gap: space.s, paddingVertical: space.s },
  group: { gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
})
