import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { loadShopMaterials } from '../../../../../apis/clients'
import type { Draft, OrderCatalog } from '../../../../../front/src/domain/orders'
import type { PublicShop } from '../../../../../front/src/domain/shops'
import { useClientRequests } from '../../../lib/client'
import { prepare } from '../../../lib/outbox'
import { useShop } from '../../../lib/shops'
import { client } from '../../../lib/supabase'
import { useRemote } from '../../../lib/useRemote'
import { newId } from '../../../lib/webCrypto'
import { DesignOptions, DesignPreview, useDesign, type DesignPart } from '../../../ui/Designer'
import { Notice, Segments } from '../../../ui/form'
import { AppText, Button, Message, Skeleton } from '../../../ui/kit'
import { space, useTheme } from '../../../ui/theme'

type Start = { draft: Draft; name: string; note: string }
const tabs: Parameters<typeof Segments<DesignPart>>[0]['options'] = [
  { value: 'tela', label: 'Prenda y tela', picture: 'tela' }, { value: 'corte', label: 'Corte', picture: 'tijeras' },
  { value: 'bordado', label: 'Bordado', picture: 'bordado' }, { value: 'talla', label: 'Talla y piezas', picture: 'medidas' },
]

function Designer({ shop, catalog, requestId, start }: { shop: PublicShop; catalog: OrderCatalog; requestId?: string; start?: Start }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const design = useDesign(catalog, start?.draft)
  const [id, setId] = useState(() => requestId ?? newId())
  const [tab, setTab] = useState<DesignPart>('tela')
  const { finalDraft } = design
  const embroiders = catalog.embroideries.length > 0 && catalog.threads.length > 0

  function review() {
    const issue = design.issue()
    design.setError(issue)
    if (issue) return
    prepare({
      id, slug: shop.slug, shopName: shop.name, title: 'Tu diseño', canSave: true, content: { kind: 'custom', draft: finalDraft },
      name: start?.name ?? '', note: start?.note ?? '',
      summary: `${finalDraft.garment}, talla ${finalDraft.size}, ${finalDraft.quantity} ${finalDraft.quantity === '1' ? 'pieza' : 'piezas'}.`,
      // Lo que sigue después de enviar es otra solicitud; un borrador guardado se sigue editando.
      onDone: (sent) => { if (sent) setId(newId()) },
    })
    router.push('/enviar')
  }

  return <View style={styles.fill}>
    <DesignPreview design={design} catalog={catalog} />
    <Segments value={tab} onChange={setTab} options={tabs.filter(({ value }) => value !== 'bordado' || embroiders)} />
    <ScrollView key={tab} style={styles.fill} contentContainerStyle={styles.options}>
      <DesignOptions design={design} catalog={catalog} part={tab} />
      {tab === 'talla' && <AppText variant="small" muted>El dibujo es de referencia. El tono real de la tela puede variar.</AppText>}
    </ScrollView>
    <View style={[styles.bar, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>
      <Notice text={design.error} />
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
  options: { padding: space.l, gap: space.xl },
  bar: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
})
