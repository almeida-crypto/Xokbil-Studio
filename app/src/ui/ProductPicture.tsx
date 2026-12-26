import { Image } from 'expo-image'
import { useMemo } from 'react'
import { View } from 'react-native'
import type { RequestSnapshot, ClientRequest, ShopRequest } from '../../../front/src/domain/clients'
import { draftEmbroideries, type Draft, type OrderCatalog } from '../../../front/src/domain/orders'
import { drawingNumber, threadTone } from '../../../front/src/ui/garmentShape'
import { Garment, sampleEmbroidery } from './Garment'
import { Icon } from './Icon'
import { useTheme } from './theme'

export type Pictured = {
  garment: string; collar: string; sleeve: string; fabricName: string; colorHex?: string; designName?: string; photoUrl?: string
}

/** Foto real de la prenda o, si aún no tiene, su dibujo. */
export function ProductPicture({ product, label }: { product: Pictured; label?: string }) {
  const { colors } = useTheme()
  const embroideries = useMemo(() => sampleEmbroidery(product.designName), [product.designName])
  return <View style={{ flex: 1, backgroundColor: colors.previewBg }}>
    {product.photoUrl
      ? <Image source={product.photoUrl} style={{ flex: 1 }} contentFit="cover" transition={220} accessibilityLabel={label} />
      : <Garment garment={product.garment} collar={product.collar} sleeve={product.sleeve} fabricName={product.fabricName}
        colorHex={product.colorHex} embroideries={embroideries} />}
  </View>
}

/** Dibujo de un diseño a medida, con el catálogo del taller o con los nombres guardados al enviarlo. */
export function DraftPicture({ draft, catalog, snapshot, back }: {
  draft: Draft; catalog?: OrderCatalog; snapshot?: RequestSnapshot; back?: boolean
}) {
  const { colors } = useTheme()
  const fabric = catalog?.fabrics.find(({ id }) => id === draft.fabricId)
  const embroideries = useMemo(() => draftEmbroideries(draft).map((item, index) => {
    const saved = snapshot?.embroideries?.[index]
    const thread = catalog?.threads.find(({ id }) => id === item.threadIds[0])
    return {
      zone: item.zone, repeat: Number(item.repeat) || 1, mirror: item.mirror,
      design: catalog?.embroideries.find(({ id }) => id === item.designId)?.name ?? saved?.designName ?? '',
      thread: thread ? threadTone(thread.name, thread.colorHex) : threadTone(saved?.threadName, saved?.threadColorHex),
    }
  }), [draft, catalog, snapshot])
  const pleats = useMemo(() => ({
    front: drawingNumber(draft.frontPleats), back: drawingNumber(draft.backPleats),
    width: drawingNumber(draft.pleatWidth), gap: drawingNumber(draft.pleatGap),
  }), [draft.frontPleats, draft.backPleats, draft.pleatWidth, draft.pleatGap])
  return <View style={{ flex: 1, backgroundColor: colors.previewBg }}>
    <Garment garment={draft.garment} collar={draft.collar} sleeve={draft.sleeve} pockets={draft.pockets} pleats={pleats} back={back}
      fabricName={fabric?.name ?? snapshot?.fabricName ?? ''} colorHex={fabric?.colorHex ?? snapshot?.fabricColorHex} embroideries={embroideries} />
  </View>
}

/** Imagen de una solicitud: el diseño, la prenda apartada o el paquete de mayoreo. */
export function RequestPicture({ request, back }: { request: ClientRequest | ShopRequest; back?: boolean }) {
  const { colors } = useTheme()
  const { draft, snapshot } = request
  if (draft) return <DraftPicture draft={draft} snapshot={snapshot} back={back} />
  if (request.kind === 'wholesale') {
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.previewBg }}>
      <Icon name="box" color={colors.muted} size={34} />
    </View>
  }
  return <ProductPicture product={{
    garment: snapshot.garment ?? 'Guayabera tradicional', collar: snapshot.collar ?? 'Camisero', sleeve: snapshot.sleeve ?? 'Larga',
    fabricName: snapshot.fabricName ?? '', colorHex: snapshot.fabricColorHex, photoUrl: snapshot.photoUrl,
  }} />
}
