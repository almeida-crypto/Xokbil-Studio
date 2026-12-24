import { useCallback, useState, type FormEvent } from 'react'
import { businessError, useWorkshopData, type DataProps } from '../../../../apis/errors'
import { loadFinishedGarments } from '../../../../apis/finishedGarments'
import { loadShopProfile, saveProduct, saveShopProfile } from '../../../../apis/shops'
import type { FinishedGarment } from '../../domain/finishedGarments'
import { emptyShopProfile, parseShopProfile, productFromGarment, shopUrl, type ShopProfile } from '../../domain/shops'
import { money } from '../../lib/format'
import { DataTable, type DataTableColumn } from '../../ui/DataTable'
import { EmptyState } from '../../ui/EmptyState'
import { LoadingData } from '../../ui/LoadingData'
import { PageHeader } from '../../ui/PageHeader'
import { ProductVisual } from '../../ui/ProductVisual'
import { Icon } from '../../ui/visuals'

async function loadCatalog(client: DataProps['client'], workshop: string, signal: AbortSignal) {
  const [{ slug, profile }, items] = await Promise.all([
    loadShopProfile(client, workshop, signal), loadFinishedGarments(client, workshop, signal),
  ])
  return { slug, profile: profile ?? emptyShopProfile, items }
}

/** «Mi catálogo»: datos públicos del negocio, enlace para compartir y prendas que se muestran. */
export function CatalogPage({ client, workshop, workshopName }: DataProps & { workshopName: string }) {
  const { data, setData, failed, retry } = useWorkshopData(client, workshop, useCallback(loadCatalog, []))
  const [saving, setSaving] = useState(false)
  const [savingItem, setSavingItem] = useState('')
  const [error, setError] = useState('')
  const [itemError, setItemError] = useState('')
  const [notice, setNotice] = useState('')

  if (!data) return <LoadingData title="Mi catálogo" failed={failed} retry={retry} />
  const { profile, items } = data
  const url = shopUrl(window.location.origin, data.slug)
  const published = items.filter((item) => item.published)
  const withoutPhoto = published.filter((item) => !item.photoUrl).length

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    const form = new FormData(event.currentTarget)
    const text = (name: keyof ShopProfile) => String(form.get(name) ?? '')
    const parsed = parseShopProfile({
      published: form.get('published') === 'on', headline: text('headline'), city: text('city'),
      address: text('address'), hours: text('hours'), whatsapp: text('whatsapp'),
    })
    setNotice('')
    if ('field' in parsed) { setError(parsed.message); return }
    setError('')
    setSaving(true)
    try {
      await saveShopProfile(client, workshop, parsed)
      setData((current) => current && { ...current, profile: parsed })
      setNotice(parsed.published ? 'Tu catálogo está publicado.' : 'Datos guardados. Tu catálogo no está publicado.')
    } catch (failure) {
      setError(businessError(failure) ?? 'No pudimos guardar los datos de tu tienda. Intenta de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  async function togglePublished(item: FinishedGarment) {
    if (savingItem) return
    setSavingItem(item.id)
    setItemError('')
    try {
      await saveProduct(client, workshop, item.id, { ...productFromGarment(item), published: !item.published })
      setData((current) => current && {
        ...current, items: current.items.map((entry) => entry.id === item.id ? { ...entry, published: !item.published } : entry),
      })
    } catch (failure) {
      setItemError(businessError(failure) ?? 'No pudimos cambiar la prenda. Intenta de nuevo.')
    } finally {
      setSavingItem('')
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Enlace copiado.')
    } catch {
      setNotice(`Copia este enlace: ${url}`)
    }
  }

  const columns: DataTableColumn<FinishedGarment>[] = [
    {
      key: 'thumb', header: 'Vista', width: '56px', mobileRole: 'thumb',
      render: (item) => <span className="table-thumb" aria-hidden="true"><ProductVisual product={item} /></span>,
    },
    {
      key: 'name', header: 'Prenda', mobileRole: 'primary',
      render: (item) => <div className="table-cell-stack">
        <strong>{item.title ?? item.garment}</strong>
        <span className="meta">{item.code} · Talla {item.size} · {item.fabricName}{item.photoUrl ? '' : ' · Sin foto'}</span>
      </div>,
    },
    { key: 'price', header: 'Precio', align: 'end', width: '120px', mobileRole: 'value', render: (item) => money.format(item.unitPriceCents / 100) },
    {
      key: 'published', header: 'Mostrar', width: '150px', mobileRole: 'action',
      render: (item) => <label className="check-field">
        <input type="checkbox" checked={item.published} disabled={savingItem !== ''} onChange={() => void togglePublished(item)}
          aria-label={`Mostrar ${item.code} en el catálogo`} />
        {item.published ? 'Publicada' : 'Oculta'}
      </label>,
    },
  ]

  return <>
    <PageHeader
      title="Mi catálogo"
      subtitle="La página pública de tu negocio. Tus clientes la ven sin crear una cuenta."
      tag={<span className={`tag ${profile.published ? 'invite-status-active' : 'invite-status-expired'}`}>{profile.published ? 'Publicado' : 'Sin publicar'}</span>}
      secondaryActions={profile.published ? [
        { label: 'Copiar enlace', icon: 'copy', onClick: () => void copyLink() },
        { label: 'Compartir', icon: 'share', href: `https://wa.me/?text=${encodeURIComponent(`Mira el catálogo de ${workshopName}: ${url}`)}` },
      ] : []}
      primaryAction={profile.published
        ? <a className="button" href={url} target="_blank" rel="noopener noreferrer"><Icon name="eye" />Ver mi catálogo</a>
        : undefined}
    />
    {notice && <p className="meta" role="status" style={{ marginBottom: 12 }}>{notice}</p>}

    <form className="card workflow-card" onSubmit={(event) => void submit(event)} noValidate style={{ maxWidth: '52rem', marginBottom: 20 }}>
      <h2>Datos de tu tienda</h2>
      <div className="field">
        <label htmlFor="sp-headline">Frase de presentación (opcional)</label>
        <input id="sp-headline" name="headline" maxLength={160} defaultValue={profile.headline} placeholder="Ej. Guayaberas de lino hechas en Tekit" />
      </div>
      <div className="form-grid">
        <div className="field">
          <label htmlFor="sp-city">Ciudad</label>
          <input id="sp-city" name="city" maxLength={60} defaultValue={profile.city} placeholder="Ej. Mérida" />
        </div>
        <div className="field">
          <label htmlFor="sp-whatsapp">WhatsApp (10 dígitos)</label>
          <input id="sp-whatsapp" name="whatsapp" type="tel" inputMode="tel" maxLength={20} defaultValue={profile.whatsapp} />
        </div>
        <div className="field">
          <label htmlFor="sp-address">Dirección (opcional)</label>
          <input id="sp-address" name="address" maxLength={160} defaultValue={profile.address} />
        </div>
        <div className="field">
          <label htmlFor="sp-hours">Horario (opcional)</label>
          <input id="sp-hours" name="hours" maxLength={120} defaultValue={profile.hours} placeholder="Ej. Lunes a sábado, 9 a 7" />
        </div>
      </div>
      <label className="check-field">
        <input type="checkbox" name="published" defaultChecked={profile.published} />
        Publicar mi catálogo
      </label>
      <p className="meta">Se hacen públicos estos datos y las prendas marcadas abajo. Nunca se muestran tus costos ni cuántas piezas te quedan.</p>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="form-actions">
        <button type="submit" className="button" disabled={saving}>{saving ? 'Guardando…' : 'Guardar'}</button>
      </div>
    </form>

    <section className="data-surface" aria-labelledby="catalog-items-title">
      <div className="section-heading section-heading-padded">
        <div>
          <h2 id="catalog-items-title">Prendas del catálogo</h2>
          <p className="meta">{published.length} de {items.length} publicadas{withoutPhoto > 0 ? ` · ${withoutPhoto} sin foto` : ''}</p>
        </div>
      </div>
      {itemError && <p className="field-error" role="alert" style={{ margin: '0 16px 12px' }}>{itemError}</p>}
      <DataTable rows={items} getRowKey={(item) => item.id} columns={columns} caption="Prendas del catálogo público"
        empty={<EmptyState message="Aún no tienes prendas registradas." action={{ label: 'Ir a Productos', icon: 'tag', to: '/inventario?tab=prendas' }} />} />
    </section>
  </>
}
