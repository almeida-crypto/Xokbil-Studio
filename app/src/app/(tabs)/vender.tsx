import { Redirect } from 'expo-router'

/** La pestaña Vender abre la venta encima de lo que se estaba viendo; ver `_layout.tsx`. */
export default function SellTab() {
  return <Redirect href="/negocio" />
}
