import { Garment } from './Garment'

/** Foto real de la prenda o, si aún no tiene, su dibujo con la tela, el cuello y la manga registrados. */
export function ProductVisual({ product, alt = '' }: {
  product: {
    garment: string; collar: string; sleeve: string; fabricName: string; fabricColorHex?: string; designName?: string; photoUrl?: string
  }
  alt?: string
}) {
  if (product.photoUrl) return <img src={product.photoUrl} alt={alt} loading="lazy" decoding="async" />
  const traditional = product.garment === 'Guayabera tradicional'
  return <Garment back={false} garment={product.garment} collar={product.collar} sleeve={product.sleeve}
    pockets={traditional ? 'Cuatro bolsas' : 'Dos bolsas'} frontPleats={traditional ? 6 : 0} backPleats={0}
    pleatWidth={0.3} pleatGap={0.3} fabric={product.fabricName} fabricColor={product.fabricColorHex}
    design={product.designName} placement={product.designName ? 'left' : undefined} animated={false} />
}
