import type { ClientRequest, ShopRequest } from '../domain/clients'
import { DraftVisual } from './DraftVisual'
import { ProductVisual } from './ProductVisual'
import { Icon } from './visuals'

/** Imagen de una solicitud: el diseño, la prenda apartada o el paquete de mayoreo. */
export function RequestVisual({ request, back }: { request: ClientRequest | ShopRequest; back?: boolean }) {
  const { draft, snapshot } = request
  if (draft) return <DraftVisual draft={draft} snapshot={snapshot} back={back} animated={false} />
  if (request.kind === 'wholesale') return <span className="request-bundle"><Icon name="box" /></span>
  return <ProductVisual product={{
    garment: snapshot.garment ?? 'Guayabera tradicional', collar: snapshot.collar ?? 'Camisero', sleeve: snapshot.sleeve ?? 'Larga',
    fabricName: snapshot.fabricName ?? '', fabricColorHex: snapshot.fabricColorHex, photoUrl: snapshot.photoUrl,
  }} />
}
