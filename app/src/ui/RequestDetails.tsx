import { StyleSheet, View } from 'react-native'
import { requestStatusLabels, requestTone, type ClientRequest, type RequestStatus, type ShopRequest } from '../../../front/src/domain/clients'
import { draftEmbroideries, embroideryZoneLabels } from '../../../front/src/domain/orders'
import { formatDay } from '../../../front/src/lib/format'
import { price } from '../lib/shops'
import { Card, Facts } from './form'
import { AppText, Tag, type TagTone } from './kit'
import { space } from './theme'

const tones: Record<ReturnType<typeof requestTone>, TagTone> = { info: 'plain', neutral: 'plain', warning: 'wait', success: 'ok', error: 'out' }

export function RequestTag({ status, label }: { status: RequestStatus; label?: string }) {
  return <Tag label={label ?? requestStatusLabels[status]} tone={tones[requestTone(status)]} />
}

/** Qué se pidió y qué respondió la tienda. Lo usan la vista del cliente y la del negocio. */
export function RequestDetails({ request, mine }: { request: ClientRequest | ShopRequest; mine?: boolean }) {
  const { draft, snapshot, totalCents, unitCents, depositCents = 0 } = request
  const embroideries = draft ? draftEmbroideries(draft) : []
  return <>
    <Card title={mine ? 'Lo que pediste' : 'Lo que pide'}>
      <Facts items={[
        ...draft ? [
          ['Prenda', `${draft.garment}, talla ${draft.size}`],
          ['Tela', snapshot.fabricName],
          ['Corte', `Cuello ${draft.collar.toLocaleLowerCase('es-MX')}, manga ${draft.sleeve.toLocaleLowerCase('es-MX')}, ${draft.pockets.toLocaleLowerCase('es-MX')}`],
          ['Alforzas', `${draft.frontPleats} al frente y ${draft.backPleats} en espalda, por lado`],
          ['Bordado', embroideries.length ? embroideries.map((item, index) => {
            const saved = snapshot.embroideries?.[index]
            return [embroideryZoneLabels[item.zone], saved?.designName, saved?.threadName].filter(Boolean).join(' · ')
          }).join('\n') : 'Sin bordado'],
        ] as const : [],
        ...request.kind === 'reserve' ? [
          ['Prenda', `${snapshot.garment}, talla ${snapshot.size}`], ['Código', snapshot.code], ['Tela', snapshot.fabricName],
        ] as const : [],
        ['Piezas', String(request.quantity)],
      ]} />
      {snapshot.lines?.map((line) => <View key={line.code} style={styles.line}>
        <View style={styles.fill}><AppText>{line.title ?? line.garment}</AppText><AppText variant="small" muted>Talla {line.size} · {line.code}</AppText></View>
        <AppText variant="strong">{line.quantity} pza.</AppText>
      </View>)}
      {request.clientNote !== '' && <View><AppText variant="strong">{mine ? 'Tu mensaje' : 'Mensaje del cliente'}</AppText><AppText>{request.clientNote}</AppText></View>}
    </Card>
    {unitCents !== undefined && totalCents !== undefined && <Card title={mine ? 'Respuesta de la tienda' : 'Cotización'}>
      <Facts items={[
        ['Por pieza', price(unitCents)], ['Total', price(totalCents)], ['Anticipo', depositCents ? price(depositCents) : 'Sin anticipo'],
        ['Al entregar', price(totalCents - depositCents)], ['Entrega', request.readyOn && formatDay(request.readyOn)],
      ]} />
      {request.shopNote !== '' && <View><AppText variant="strong">Nota de la tienda</AppText><AppText>{request.shopNote}</AppText></View>}
    </Card>}
  </>
}

const styles = StyleSheet.create({ line: { flexDirection: 'row', gap: space.m, alignItems: 'center' }, fill: { flex: 1 } })
