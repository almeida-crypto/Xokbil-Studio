import type { RequestSnapshot } from '../domain/clients'
import { draftEmbroideries, type Draft, type OrderCatalog } from '../domain/orders'
import { Garment } from './Garment'
import { drawingNumber, threadTone } from './garmentShape'

/** Dibujo de un diseño a medida. Usa el catálogo del taller o, si ya se envió, los nombres guardados. */
export function DraftVisual({ draft, catalog, snapshot, back = false, animated = true }: {
  draft: Draft; catalog?: OrderCatalog; snapshot?: RequestSnapshot; back?: boolean; animated?: boolean
}) {
  const fabric = catalog?.fabrics.find(({ id }) => id === draft.fabricId)
  const embroideries = draftEmbroideries(draft).map((item, index) => {
    const saved = snapshot?.embroideries?.[index]
    const threads = item.threadIds.map((id) => catalog?.threads.find((thread) => thread.id === id))
    const threadName = threads[0]?.name ?? saved?.threadName
    return {
      zone: item.zone, repeat: Number(item.repeat) || 1, mirror: item.mirror,
      colors: threads[0] ? threads.map((thread) => thread && threadTone(thread.name, thread.colorHex).fill)
        : [threadTone(saved?.threadName, saved?.threadColorHex).fill],
      fallbackDesign: catalog?.embroideries.find(({ id }) => id === item.designId)?.name ?? saved?.designName,
      fallbackThread: threadName,
    }
  })
  return <Garment back={back} garment={draft.garment} collar={draft.collar} sleeve={draft.sleeve} pockets={draft.pockets}
    frontPleats={drawingNumber(draft.frontPleats)} backPleats={drawingNumber(draft.backPleats)}
    pleatWidth={drawingNumber(draft.pleatWidth)} pleatGap={drawingNumber(draft.pleatGap)}
    fabric={fabric?.name ?? snapshot?.fabricName} fabricColor={fabric?.colorHex ?? snapshot?.fabricColorHex}
    embroideries={embroideries} animated={animated} />
}
