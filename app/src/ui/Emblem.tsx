import Svg, { Path } from 'react-native-svg'
import { EMBLEM_PATHS, EMBLEM_RADIUS } from '../../../front/src/domain/emblem'
import { brand } from './theme'

const side = EMBLEM_RADIUS * 2 + 1
const viewBox = `${-side / 2} ${-side / 2} ${side} ${side}`

/** Emblema de Xokbil en punto de cruz, con las mismas puntadas que la web. */
export function Emblem({ size, band = brand.sand, petal = brand.jade }: { size: number; band?: string; petal?: string }) {
  return <Svg width={size} height={size} viewBox={viewBox} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Path d={EMBLEM_PATHS.band} fill={band} />
    <Path d={EMBLEM_PATHS.petal} fill={petal} />
    <Path d={EMBLEM_PATHS.core} fill={band} />
  </Svg>
}
