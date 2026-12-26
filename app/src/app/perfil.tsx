import { router } from 'expo-router'
import { useClientProfile } from '../lib/client'
import { success } from '../lib/feedback'
import { Page } from '../ui/form'
import { Gate } from '../ui/Gate'
import { Message, Skeleton } from '../ui/kit'
import { ProfileForm } from '../ui/ProfileForm'

function Profile() {
  const { data, failed, retry, update } = useClientProfile()
  if (data === undefined) return failed
    ? <Message title="Sin conexión" detail="No pudimos cargar tus datos." action={{ label: 'Reintentar', onPress: () => void retry() }} />
    : <Page><Skeleton style={{ height: 320 }} /></Page>
  return <Page><ProfileForm initial={data} onSaved={(value) => { update(() => value); success('Datos guardados.'); router.back() }} /></Page>
}

export default function ProfileScreen() {
  return <Gate title="Entra para guardar tus datos" reason="Tus medidas te sirven en cualquier tienda." back="/perfil"><Profile /></Gate>
}
