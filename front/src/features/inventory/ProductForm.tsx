import { useEffect, useState, type FormEvent } from 'react'
import type { FinishedGarment } from '../../domain/finishedGarments'
import type { InventoryCatalog } from '../../domain/inventory'
import { collars, garments, sizes, sleeves } from '../../domain/orders'
import { checkProductPhoto, parseProduct, productLimits, type ParsedProduct } from '../../domain/shops'
import { imageAccept } from '../../domain/embroideryFiles'

/** Cambio de foto: un archivo nuevo, quitar la actual o dejarla igual. */
export type PhotoChange = File | 'remove' | undefined
export type SaveProduct = (id: string, product: ParsedProduct, photo: PhotoChange) => Promise<{ message: string } | undefined>

const formId = 'product-form'
export { formId as productFormId }

/** Alta y edición de una prenda. Sin telas en inventario pide la tela y el color a mano. */
export function ProductForm({ item, catalog, onSave, onSaved, onSaving }: {
  item?: FinishedGarment
  catalog: InventoryCatalog
  onSave: SaveProduct
  onSaved: (code: string) => void
  onSaving: (saving: boolean) => void
}) {
  // El identificador se conserva mientras el formulario está abierto: reintentar no duplica la prenda.
  const [id] = useState(() => item?.id ?? crypto.randomUUID())
  const [fabricId, setFabricId] = useState(item ? item.fabricId ?? '' : catalog.fabrics[0]?.id ?? '')
  const [photo, setPhoto] = useState<PhotoChange>()
  const [preview, setPreview] = useState('')
  const [problem, setProblem] = useState('')

  useEffect(() => {
    if (!(photo instanceof File)) { setPreview(''); return }
    const url = URL.createObjectURL(photo)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    const parsed = parseProduct({
      code: text('code'), title: text('title'), description: text('description'), garment: text('garment'), size: text('size'),
      fabricId, fabricName: text('fabricName'), colorHex: fabricId ? '' : text('colorHex'), collar: text('collar'),
      sleeve: text('sleeve'), designId: text('designId'), embroideryNote: text('embroideryNote'), unitPrice: text('unitPrice'),
      published: form.get('published') === 'on',
    }, catalog.fabrics.map((fabric) => fabric.id), catalog.embroideries.map((design) => design.id))
    if ('field' in parsed) { setProblem(parsed.message); return }
    setProblem('')
    onSaving(true)
    try {
      const failure = await onSave(id, parsed, photo)
      if (failure) setProblem(failure.message)
      else onSaved(parsed.code)
    } finally {
      onSaving(false)
    }
  }

  const currentPhoto = preview || (photo === 'remove' ? '' : item?.photoUrl ?? '')

  return <form id={formId} className="workflow-card" onSubmit={(event) => void submit(event)} noValidate>
    <div className="form-grid">
      <div className="field">
        <label htmlFor="pr-code">Código</label>
        <input id="pr-code" name="code" maxLength={productLimits.code} defaultValue={item?.code} required autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="pr-price">Precio de venta (MXN)</label>
        <input id="pr-price" name="unitPrice" inputMode="decimal" required
          defaultValue={item ? (item.unitPriceCents / 100).toFixed(2) : ''} />
      </div>
    </div>
    <div className="field">
      <label htmlFor="pr-title">Nombre del modelo (opcional)</label>
      <input id="pr-title" name="title" maxLength={productLimits.title} defaultValue={item?.title} placeholder="Ej. Presidencial de lino" />
    </div>
    <div className="form-grid">
      <div className="field">
        <label htmlFor="pr-garment">Prenda</label>
        <select id="pr-garment" name="garment" defaultValue={item?.garment ?? garments[0]}>
          {garments.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pr-size">Talla</label>
        <select id="pr-size" name="size" defaultValue={item?.size ?? '40'}>
          {sizes.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pr-collar">Cuello</label>
        <select id="pr-collar" name="collar" defaultValue={item?.collar ?? collars[0]}>
          {collars.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
      <div className="field">
        <label htmlFor="pr-sleeve">Manga</label>
        <select id="pr-sleeve" name="sleeve" defaultValue={item?.sleeve ?? sleeves[0]}>
          {sleeves.map((option) => <option key={option}>{option}</option>)}
        </select>
      </div>
    </div>
    {catalog.fabrics.length > 0 && <div className="field">
      <label htmlFor="pr-fabric">Tela</label>
      <select id="pr-fabric" value={fabricId} onChange={(event) => setFabricId(event.target.value)}>
        {catalog.fabrics.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
        <option value="">Otra tela (escribirla)</option>
      </select>
    </div>}
    {!fabricId && <div className="form-grid">
      <div className="field">
        <label htmlFor="pr-fabric-name">Tela y color</label>
        <input id="pr-fabric-name" name="fabricName" maxLength={productLimits.fabricName} placeholder="Ej. Lino blanco"
          defaultValue={item && !item.fabricId ? item.fabricName : ''} />
      </div>
      <div className="field">
        <label htmlFor="pr-color">Color para el dibujo</label>
        <input id="pr-color" name="colorHex" type="color" className="color-input" defaultValue={item?.fabricColorHex ?? '#F7F4EC'} />
      </div>
    </div>}
    {catalog.embroideries.length > 0 && <div className="field">
      <label htmlFor="pr-design">Bordado (opcional)</label>
      <select id="pr-design" name="designId" defaultValue={item?.designId ?? ''}>
        <option value="">Sin bordado</option>
        {catalog.embroideries.map((option) => <option key={option.id} value={option.id}>{option.name}</option>)}
      </select>
    </div>}
    <div className="field">
      <label htmlFor="pr-note">{catalog.embroideries.length > 0 ? 'Nota de bordado (opcional)' : 'Bordado (opcional)'}</label>
      <input id="pr-note" name="embroideryNote" maxLength={productLimits.note} defaultValue={item?.embroideryNote}
        placeholder="Ej. Pechera calada en hilo blanco" />
    </div>
    <div className="field">
      <label htmlFor="pr-description">Descripción para tus clientes (opcional)</label>
      <textarea id="pr-description" name="description" rows={3} maxLength={productLimits.description} defaultValue={item?.description} />
    </div>

    <div className="photo-field">
      {currentPhoto && <img src={currentPhoto} alt="Foto de la prenda" />}
      <div className="field">
        <label htmlFor="pr-photo">{currentPhoto ? 'Cambiar foto' : 'Foto de la prenda (opcional)'}</label>
        <input id="pr-photo" type="file" accept={imageAccept} onChange={(event) => {
          const file = event.target.files?.[0]
          if (!file) return
          const checked = checkProductPhoto(file)
          if ('message' in checked) { setProblem(checked.message); event.target.value = ''; return }
          setProblem('')
          setPhoto(file)
        }} />
        <span className="meta">PNG, JPG o WebP de hasta 5 MB. La foto es pública.</span>
      </div>
      {currentPhoto && <button type="button" className="button button-secondary"
        onClick={() => setPhoto(photo instanceof File ? undefined : 'remove')}>Quitar foto</button>}
    </div>

    <label className="check-field">
      <input type="checkbox" name="published" defaultChecked={item?.published} />
      Mostrar en mi catálogo público
    </label>
    {problem && <p className="field-error" role="alert">{problem}</p>}
  </form>
}
