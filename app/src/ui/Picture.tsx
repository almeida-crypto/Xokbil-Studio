import { memo } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { pictures, type PictureName, type Stroke } from './pictures'
import { useTheme, type Palette } from './theme'

export type { PictureName }

/** Dibujo de referencia de una tarea o una cosa del negocio. El texto que lo acompaña ya lo nombra. */
export const Picture = memo(function Picture({ name, size = 40 }: { name: PictureName; size?: number }) {
  const strokes: readonly Stroke[] = pictures[name]
  return <Svg width={size} height={size} viewBox="0 0 48 48" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {strokes.map((stroke, index) => <Path key={index} d={stroke.d} fill={stroke.fill ?? 'none'} stroke={stroke.line} strokeWidth={stroke.line ? stroke.width ?? 1.6 : 0}
      strokeLinecap="round" strokeLinejoin="round" />)}
  </Svg>
})

/** Fondo suave de cada dibujo, del mismo tono en toda la app. */
export function pictureTint(colors: Palette, name: PictureName) {
  switch (name) {
    case 'venta': case 'tienda': case 'hilo': case 'entregada': return colors.assemblyBg
    case 'pedido': case 'espera': case 'cobrar': case 'etiqueta': case 'caja': case 'alerta': case 'medidas': case 'sol': return colors.pendingBg
    case 'prenda': case 'tijeras': case 'mensaje': case 'tela': case 'luna': return colors.cuttingBg
    case 'bordado': return colors.embroideryBg
    case 'vacio': case 'sinRed': case 'celular': return colors.surfaceMuted
    default: return colors.readyBg
  }
}

export function PictureTile({ name, size = 48 }: { name: PictureName; size?: number }) {
  const { colors } = useTheme()
  return <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: pictureTint(colors, name) }]}>
    <Picture name={name} size={size * 0.7} />
  </View>
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } })
