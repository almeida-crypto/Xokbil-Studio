import { Image } from 'expo-image'
import { router, Stack, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { removeProductPhoto, saveProduct, uploadProductPhoto } from '../../../../apis/shops'
import type { FinishedGarment } from '../../../../front/src/domain/finishedGarments'
import type { InventoryCatalog } from '../../../../front/src/domain/inventory'
import { collars, garments, sizes, sleeves } from '../../../../front/src/domain/orders'
import { checkProductPhoto, parseProduct, productLimits, type ProductInput } from '../../../../front/src/domain/shops'
import { fabricTone } from '../../../../front/src/ui/garmentShape'
import { useWorkshop } from '../../lib/business'
import { success, toast } from '../../lib/feedback'
import { pickPhoto, readFile, type PickedFile } from '../../lib/files'
import { client } from '../../lib/supabase'
import { useAction } from '../../lib/useAction'
import { Loading, refreshWorkshop, useGarments, useMaterials, withWorkshop } from '../../lib/workshop'
import { newId } from '../../lib/webCrypto'
import { Actions, Card, Choices, Field, Notice, Page, plain, Toggle } from '../../ui/form'
import { Button, Message } from '../../ui/kit'
import { ProductPicture } from '../../ui/ProductPicture'
import { radius, space } from '../../ui/theme'

const tones = [['#F7F4EC', 'Blanco'], ['#E9DDC4', 'Arena'], ['#BFD5E3', 'Azul cielo'], ['#24364F', 'Marino'], ['#C9D8C2', 'Verde claro'], ['#E8C9C4', 'Rosa'], ['#4A4A4A', 'Gris'], ['#1E1E1E', 'Negro']] as const

/** Alta y edición de una prenda. Sin telas en inventario pide la tela y el color a mano. */
function ProductForm({ item, catalog }: { item?: FinishedGarment; catalog: InventoryCatalog }) {
  const { id: workshop } = useWorkshop()
  // El identificador se conserva mientras el formulario está abierto: reintentar no duplica la prenda.
  const [id] = useState(() => item?.id ?? newId())
  const [values, setValues] = useState<ProductInput>(() => ({
    code: item?.code ?? '', title: item?.title ?? '', description: item?.description ?? '', garment: item?.garment ?? garments[0], size: item?.size ?? '40',
    fabricId: item ? item.fabricId ?? '' : catalog.fabrics[0]?.id ?? '', fabricName: item && !item.fabricId ? item.fabricName : '',
    colorHex: item?.fabricColorHex ?? '#F7F4EC', collar: item?.collar ?? collars[0], sleeve: item?.sleeve ?? sleeves[0], designId: item?.designId ?? '',
    embroideryNote: item?.embroideryNote ?? '', unitPrice: item ? (item.unitPriceCents / 100).toFixed(2) : '', published: item?.published ?? false,
  }))
  const [photo, setPhoto] = useState<PickedFile | 'remove'>()
  const { pending, error, setError, run } = useAction()
  const set = <Key extends keyof ProductInput>(key: Key) => (value: ProductInput[Key]) => { setValues((current) => ({ ...current, [key]: value })); setError('') }
  const fabric = catalog.fabrics.find((option) => option.id === values.fabricId)
  const photoUri = photo === 'remove' ? undefined : photo?.uri ?? item?.photoUrl

  async function choose(from: 'library' | 'camera') {
    setError('')
    try {
      const file = await pickPhoto(from)
      if (!file) return
      const check = checkProductPhoto(file)
      if ('message' in check) return setError(check.message)
      setPhoto(file)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No pudimos abrir la foto.')
    }
  }

  function save() {
    const parsed = parseProduct({ ...values, colorHex: values.fabricId ? '' : values.colorHex }, catalog.fabrics.map((option) => option.id), catalog.embroideries.map((option) => option.id))
    if ('field' in parsed) return setError(parsed.message)
    void run('guardar', async () => {
      await saveProduct(client, workshop, id, parsed)
      try {
        if (photo === 'remove') await removeProductPhoto(client, workshop, id)
        else if (photo) await uploadProductPhoto(client, workshop, id, await readFile(photo), 'jpg')
      } catch {
        // La prenda sí quedó guardada: se avisa sin repetir el alta.
        refreshWorkshop()
        toast('Guardamos la prenda, pero no la foto. Vuelve a intentarlo.')
        return
      }
      refreshWorkshop()
      success(`${parsed.code} guardada.`)
      router.back()
    }, 'No pudimos guardar la prenda. Intenta de nuevo.')
  }

  return <Page footer={<><Notice text={error} /><Button label={pending ? 'Guardando…' : 'Guardar prenda'} busy={pending !== ''} onPress={save} /></>}>
    <Card>
      <View style={styles.picture}>{photoUri ? <Image source={photoUri} style={styles.fill} contentFit="cover" accessibilityLabel="Foto de la prenda" />
        : <ProductPicture product={{ ...values, fabricName: fabric?.name ?? values.fabricName, colorHex: fabric ? fabric.colorHex : values.colorHex,
          designName: catalog.embroideries.find((option) => option.id === values.designId)?.name }} />}</View>
      <Actions>
        <Button kind="secondary" icon="camera" label="Tomar foto" onPress={() => void choose('camera')} />
        <Button kind="secondary" label="Elegir foto" onPress={() => void choose('library')} />
        {photoUri && <Button kind="secondary" label="Quitar foto" onPress={() => setPhoto(photo && photo !== 'remove' ? undefined : 'remove')} />}
      </Actions>
      <Toggle label="Mostrar en mi catálogo" detail="La foto y los datos son públicos." value={values.published} onChange={set('published')} />
    </Card>
    <Field label="Código" value={values.code} onChangeText={set('code')} maxLength={productLimits.code} autoCapitalize="characters" autoCorrect={false} />
    <Field label="Precio de venta (MXN)" value={values.unitPrice} onChangeText={set('unitPrice')} keyboardType="decimal-pad" />
    <Field label="Nombre del modelo (opcional)" value={values.title} onChangeText={set('title')} maxLength={productLimits.title} placeholder="Ej. Presidencial de lino" />
    <Choices label="Prenda" options={plain(garments)} value={values.garment as (typeof garments)[number]} onChange={set('garment')} />
    <Choices label="Talla" options={plain(sizes)} value={values.size as (typeof sizes)[number]} onChange={set('size')} />
    <Choices label="Cuello" options={plain(collars)} value={values.collar as (typeof collars)[number]} onChange={set('collar')} />
    <Choices label="Manga" options={plain(sleeves)} value={values.sleeve as (typeof sleeves)[number]} onChange={set('sleeve')} />
    {catalog.fabrics.length > 0 && <Choices label="Tela" value={values.fabricId} onChange={set('fabricId')} options={[
      ...catalog.fabrics.map((option) => ({ value: option.id, label: option.name, color: fabricTone(option.name, option.colorHex).fill })), { value: '', label: 'Otra tela' }]} />}
    {!values.fabricId && <>
      <Field label="Tela y color" value={values.fabricName} onChangeText={set('fabricName')} maxLength={productLimits.fabricName} placeholder="Ej. Lino blanco" />
      <Choices label="Color para el dibujo" value={values.colorHex} onChange={set('colorHex')} options={[
        ...tones.some(([hex]) => hex === values.colorHex) ? [] : [{ value: values.colorHex, label: 'Actual', color: values.colorHex }],
        ...tones.map(([value, label]) => ({ value, label, color: value }))]} />
    </>}
    {catalog.embroideries.length > 0 && <Choices label="Bordado" value={values.designId} onChange={set('designId')}
      options={[{ value: '', label: 'Sin bordado' }, ...catalog.embroideries.map((option) => ({ value: option.id, label: option.name }))]} />}
    <Field label="Nota de bordado (opcional)" value={values.embroideryNote} onChangeText={set('embroideryNote')} maxLength={productLimits.note} placeholder="Ej. Pechera calada en hilo blanco" />
    <Field label="Descripción para tus clientes (opcional)" value={values.description} onChangeText={set('description')} maxLength={productLimits.description} multiline />
  </Page>
}

function ProductScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>()
  const garmentsData = useGarments()
  const materials = useMaterials()
  // El formulario conserva la prenda con la que se abrió aunque la lista se actualice.
  const item = id ? garmentsData.data?.find((entry) => entry.id === id) : undefined
  const title = <Stack.Screen options={{ title: id ? 'Editar prenda' : 'Agregar prenda' }} />
  if (!garmentsData.data || !materials.data) return <>{title}<Loading failed={garmentsData.failed || materials.failed} retry={() => { void garmentsData.retry(); void materials.retry() }} /></>
  if (id && !item) return <>{title}<Message title="No encontramos esta prenda" action={{ label: 'Volver', onPress: () => router.back() }} /></>
  return <>{title}<ProductForm item={item} catalog={materials.data} /></>
}
export default withWorkshop(ProductScreen, ['isAdmin'])

const styles = StyleSheet.create({ fill: { flex: 1 }, picture: { height: 260, borderRadius: radius.m, overflow: 'hidden', marginBottom: space.xs } })
