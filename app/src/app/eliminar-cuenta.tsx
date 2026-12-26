import { router } from 'expo-router'
import { signOutLocal } from '../../../apis/auth'
import { deleteClientAccount } from '../../../apis/clients'
import { useBusiness } from '../lib/business'
import { useClientRequests } from '../lib/client'
import { confirm, toast } from '../lib/feedback'
import { client } from '../lib/supabase'
import { useAction } from '../lib/useAction'
import { Notice, Page } from '../ui/form'
import { Gate } from '../ui/Gate'
import { AppText, Button, Message, Skeleton } from '../ui/kit'

function DeleteAccount() {
  const { data: requests, failed, retry } = useClientRequests()
  const { memberships } = useBusiness()
  const { pending, error, run } = useAction()
  if (!requests) return failed
    ? <Message title="Sin conexión" detail="No pudimos revisar tus pedidos." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 160 }} /></Page>
  const busy = requests.some(({ status }) => ['accepted', 'receipt', 'confirmed'].includes(status))

  const remove = () => run('eliminar', async () => {
    await deleteClientAccount(client, requests)
    await signOutLocal(client).catch(() => undefined)
    toast('Tu cuenta se eliminó.')
    router.dismissTo('/')
  }, 'No pudimos eliminar tu cuenta. Intenta de nuevo.')

  return <Page>
    <AppText>Se borran tus datos, medidas, diseños guardados, favoritas y comprobantes.</AppText>
    <AppText>Las tiendas conservan el registro de lo que ya te entregaron, sin tu nombre ni teléfono en las solicitudes. Si te hicieron un pedido a medida, tus datos siguen en su directorio de clientes.</AppText>
    {busy && <Notice tone="info" text="Tienes pedidos en curso. Termínalos o cancélalos antes de eliminar tu cuenta." />}
    {memberships.length > 0 && <Notice tone="info" text="Tu cuenta pertenece a un negocio. Si no se puede eliminar, primero deja el negocio desde la página web." />}
    <Notice text={error} />
    <Button kind="secondary" label={pending ? 'Eliminando…' : 'Eliminar mi cuenta'} busy={pending !== ''} disabled={busy}
      onPress={() => confirm('¿Eliminar tu cuenta para siempre?', 'No se puede deshacer.', 'Eliminar', () => void remove())} />
  </Page>
}

export default function DeleteAccountScreen() {
  return <Gate title="Entra a tu cuenta" reason="Necesitas entrar para poder eliminarla." back="/eliminar-cuenta"><DeleteAccount /></Gate>
}
