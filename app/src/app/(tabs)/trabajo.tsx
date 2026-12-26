import { Redirect } from 'expo-router'
import { useBusiness } from '../../lib/business'
import InventoryScreen from '../negocio/inventario'
import OrdersScreen from '../negocio/pedidos'
import ProductionScreen from '../negocio/produccion'

/** Lo que más se usa después del inicio: pedidos en un taller, su avance en producción o el inventario en una tienda. */
export default function WorkTab() {
  const { current, status } = useBusiness()
  if (!current) return status === 'loading' ? null : <Redirect href="/" />
  if (current.kind !== 'maker') return <InventoryScreen />
  return current.role === 'production' ? <ProductionScreen /> : <OrdersScreen />
}
