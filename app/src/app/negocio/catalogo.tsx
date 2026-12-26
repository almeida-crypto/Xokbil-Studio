import { router } from 'expo-router'
import { useState } from 'react'
import { Share, StyleSheet, View } from 'react-native'
import { loadShopProfile, saveProduct, saveShopProfile, saveShopRequestSettings } from '../../../../apis/shops'
import type { FinishedGarment } from '../../../../front/src/domain/finishedGarments'
import {
  emptyShopProfile, parseShopProfile, parseWholesaleMin, productFromGarment, type ShopProfile, type ShopRequestSettings,
} from '../../../../front/src/domain/shops'
import { useWorkshop, useWorkshopRemote } from '../../lib/business'
import { failureText, success, toast } from '../../lib/feedback'
import { price } from '../../lib/shops'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { refreshRemote } from '../../lib/useRemote'
import { publicShopUrl } from '../../lib/web'
import { Loading, refreshWorkshop, useGarments, withWorkshop } from '../../lib/workshop'
import { Card, Field, Notice, Page, Toggle } from '../../ui/form'
import { AppText, Button, Tag } from '../../ui/kit'

/** Lo que cambia aquí también se ve en la pestaña Tiendas. */
const refreshShops = () => { refreshWorkshop(); refreshRemote('shop') }

function ShopDataForm({ initial, published, onSaved }: { initial: ShopProfile; published: number; onSaved: (profile: ShopProfile) => void }) {
  const { id: workshop } = useWorkshop()
  const [values, setValues] = useState(initial)
  const { pending, error, setError, run } = useAction()
  const set = (field: Exclude<keyof ShopProfile, 'published'>) => (value: string) => { setValues((current) => ({ ...current, [field]: value })); setError('') }

  function save() {
    const parsed = parseShopProfile(values)
    if ('field' in parsed) return setError(parsed.message)
    void run('guardar', async () => {
      await saveShopProfile(client, workshop, parsed)
      onSaved(parsed)
      refreshShops()
      success(parsed.published ? 'Tu catálogo está publicado.' : 'Datos guardados. Tu catálogo no está publicado.')
    }, 'No pudimos guardar los datos de tu tienda. Intenta de nuevo.')
  }

  return <Card title="Datos de tu tienda" picture="tienda">
    <Field label="Ciudad" value={values.city} onChangeText={set('city')} maxLength={60} placeholder="Ej. Mérida" />
    <Field label="WhatsApp (10 dígitos, opcional)" value={values.whatsapp} onChangeText={set('whatsapp')} keyboardType="phone-pad" maxLength={20} />
    <Field label="Frase de presentación (opcional)" value={values.headline} onChangeText={set('headline')} maxLength={160} placeholder="Ej. Guayaberas de lino hechas en Tekit" />
    <Field label="Dirección (opcional)" value={values.address} onChangeText={set('address')} maxLength={160} />
    <Field label="Horario (opcional)" value={values.hours} onChangeText={set('hours')} maxLength={120} placeholder="Ej. Lunes a sábado, 9 a 7" />
    <Toggle label="Publicar mi catálogo" value={values.published} onChange={(value) => { setValues((current) => ({ ...current, published: value })); setError('') }}
      detail="Se hacen públicos estos datos y las prendas marcadas abajo. Nunca se muestran tus costos ni cuántas piezas te quedan." />
    {values.published && !published && <Notice tone="info" text="Todavía no marcas prendas. Hazlo abajo para que tu tienda no salga vacía." />}
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : 'Guardar tienda'} busy={pending !== ''} onPress={save} />
  </Card>
}

function RequestSettings({ initial, ready }: { initial: ShopRequestSettings; ready: boolean }) {
  const { id: workshop, isMaker } = useWorkshop()
  const [values, setValues] = useState({ ...initial, wholesale: String(initial.wholesaleMin ?? '') })
  const { pending, error, setError, run } = useAction()

  function save() {
    const minimum = parseWholesaleMin(values.wholesale)
    if ('message' in minimum) return setError(minimum.message)
    void run('guardar', async () => {
      await saveShopRequestSettings(client, workshop, {
        acceptsCustom: values.acceptsCustom, acceptsReserve: values.acceptsReserve, wholesaleMin: minimum.value ?? undefined, paymentInfo: values.paymentInfo.trim(),
      })
      refreshShops()
      success('Solicitudes actualizadas.')
    }, 'No pudimos guardar las solicitudes. Intenta de nuevo.')
  }

  return <Card title="Qué pueden pedirte" picture="mensaje">
    <AppText muted>{ready ? 'Tú confirmas precio y fecha antes de que el cliente te envíe un anticipo.' : 'Guarda primero los datos de tu tienda.'}</AppText>
    {isMaker && <Toggle label="Recibir diseños a medida" value={values.acceptsCustom} disabled={!ready} onChange={(acceptsCustom) => setValues({ ...values, acceptsCustom })} />}
    <Toggle label="Apartar prendas de mi catálogo" value={values.acceptsReserve} disabled={!ready} onChange={(acceptsReserve) => setValues({ ...values, acceptsReserve })} />
    <Field label="Mayoreo desde (piezas)" value={values.wholesale} onChangeText={(wholesale) => setValues({ ...values, wholesale })} keyboardType="number-pad" maxLength={3} editable={ready} hint="Déjalo vacío si no vendes por mayoreo." />
    <Field label="Datos para recibir el anticipo" value={values.paymentInfo} onChangeText={(paymentInfo) => setValues({ ...values, paymentInfo })} multiline maxLength={300} editable={ready}
      placeholder="Ej. Banco, CLABE y nombre del titular" hint="Solo los ve el cliente que ya aceptó tu precio." />
    <Notice text={error} />
    <Button label={pending ? 'Guardando…' : 'Guardar solicitudes'} busy={pending !== ''} disabled={!ready} onPress={save} />
  </Card>
}

function CatalogScreen() {
  const { id: workshop, name } = useWorkshop()
  const shop = useWorkshopRemote('tienda', (id, signal) => loadShopProfile(client, id, signal))
  const garments = useGarments()
  const [saving, setSaving] = useState('')
  if (!shop.data || !garments.data) return <Loading failed={shop.failed || garments.failed} retry={() => { void shop.retry(); void garments.retry() }} />
  const { slug, profile, requests } = shop.data
  const url = publicShopUrl(slug)
  const items = garments.data
  const published = items.filter((item) => item.published).length

  async function toggle(item: FinishedGarment) {
    setSaving(item.id)
    try {
      await saveProduct(client, workshop, item.id, { ...productFromGarment(item), published: !item.published })
      garments.update((rows) => rows.map((row) => row.id === item.id ? { ...row, published: !item.published } : row))
      refreshRemote('shop')
    } catch (failure) {
      toast(failureText(failure, 'No pudimos cambiar la prenda. Intenta de nuevo.'))
    } finally {
      setSaving('')
    }
  }

  return <Page>
    <View style={styles.start}><Tag label={profile?.published ? 'Publicado' : 'Sin publicar'} tone={profile?.published ? 'ok' : 'wait'} /></View>
    {profile?.published ? <>
      <Button icon="eye" label="Ver mi tienda" onPress={() => router.push({ pathname: '/tienda/[slug]', params: { slug } })} />
      <Button kind="secondary" icon="share" label="Compartir enlace" onPress={() => void Share.share({ message: `Mira el catálogo de ${name}: ${url}` })} />
    </> : <AppText>Mientras no publiques, tu negocio no aparece en Tiendas. Escribe tu ciudad, activa «Publicar mi catálogo» y marca las prendas que quieres mostrar.</AppText>}
    <ShopDataForm initial={profile ?? emptyShopProfile} published={published} onSaved={(value) => shop.update((current) => ({ ...current, profile: value }))} />
    <Card title="Prendas del catálogo" picture="prenda">
      <AppText muted>{published} de {items.length} publicadas</AppText>
      {items.map((item) => <Toggle key={item.id} label={`${item.title ?? item.garment}, talla ${item.size}`} value={item.published} disabled={saving !== ''}
        detail={[item.code, price(item.unitPriceCents), item.photoUrl ? '' : 'Sin foto'].filter(Boolean).join(' · ')} onChange={() => void toggle(item)} />)}
      {!items.length && <Button kind="secondary" icon="plus" label="Agregar prenda" onPress={() => router.push('/negocio/prenda')} />}
    </Card>
    <RequestSettings initial={requests} ready={profile !== null} />
  </Page>
}
export default withWorkshop(CatalogScreen, ['isAdmin'])

const styles = StyleSheet.create({ start: { alignItems: 'flex-start' } })
