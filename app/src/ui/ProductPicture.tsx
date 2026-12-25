import { Image } from 'expo-image'
import { View } from 'react-native'
import type { PublicProduct } from '../../../front/src/domain/shops'
import { Garment } from './Garment'
import { useTheme } from './theme'

/** Foto real de la prenda o, si aún no tiene, su dibujo. */
export function ProductPicture({ product, label }: { product: PublicProduct; label?: string }) {
  const { colors } = useTheme()
  return <View style={{ flex: 1, backgroundColor: colors.previewBg }}>
    {product.photoUrl
      ? <Image source={product.photoUrl} style={{ flex: 1 }} contentFit="cover" transition={220} accessibilityLabel={label} />
      : <Garment garment={product.garment} collar={product.collar} sleeve={product.sleeve} fabricName={product.fabricName}
        colorHex={product.colorHex} designName={product.designName} />}
  </View>
}
