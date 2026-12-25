import { memo } from 'react'
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Pattern, Stop } from 'react-native-svg'
import {
  collarPieces, fabricTone, garmentShape, motifKind, motifSpot, pleatPositions, pocketAreas, sleeveShape, threadTone, type Tone,
} from '../../../front/src/ui/garmentShape'

const mirror = 'translate(300 0) scale(-1 1)'
const thread = threadTone()

function Button({ x, y, r = 2.1 }: { x: number; y: number; r?: number }) {
  return <>
    <Circle cx={x + 0.45} cy={y + 0.65} r={r + 0.25} fill="#24170f" opacity={0.18} />
    <Circle cx={x} cy={y} r={r} fill="#f8f0df" stroke="#65543f" strokeOpacity={0.75} strokeWidth={0.55} />
  </>
}

function Piece({ d, fill, tone }: { d: string; fill: string; tone: Tone }) {
  return <>
    <Path d={d} fill={fill} stroke={tone.line} strokeWidth={1.35} />
    {tone.linen && <Path d={d} fill="url(#slub)" />}
  </>
}

function Motif({ design }: { design: string }) {
  const kind = motifKind(design)
  if (kind === 'greca') {
    return <Path d="M-14 7H-2V-5H-10V3H-6V-1M2 7H14V-5H6V3H10V-1" stroke={thread.fill} strokeWidth={2.2} strokeLinecap="square" />
  }
  if (kind === 'colibri') {
    return <G fill={thread.fill} stroke={thread.line} strokeWidth={0.6}>
      <Path d="M-9 2C-4-4 4-5 8-2L15-3 8 1C4 5-3 6-9 2Z" />
      <Path d="M-1-2C-4-10-10-12-13-11-9-6-6-3-1-1Z" />
      <Path d="M-9 2-15 7-12 1-16-1Z" />
      <Circle cx={17} cy={-7} r={2.4} />
    </G>
  }
  return <G fill={thread.fill} stroke={thread.line} strokeWidth={0.6}>
    {[0, 72, 144, 216, 288].map((angle) => <Ellipse key={angle} cx={0} cy={-5.2} rx={2.9} ry={5} transform={`rotate(${angle})`} />)}
    <Circle r={2.3} fill="#e2b04a" />
  </G>
}

/** Caja de un trazo con coordenadas absolutas (M, L, H, V, Q, C). */
function pathBox(d: string) {
  const xs: number[] = []
  const ys: number[] = []
  for (const [, command, values] of d.matchAll(/([MLHVQC])([^A-Za-z]*)/g)) {
    const numbers = (values.match(/-?\d*\.?\d+/g) ?? []).map(Number)
    numbers.forEach((value, index) => {
      if (command === 'V' || (command !== 'H' && index % 2)) ys.push(value)
      else xs.push(value)
    })
  }
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

export type GarmentLook = { garment: string; collar: string; sleeve: string; fabricName: string; colorHex?: string; designName?: string }

/** Frente de la prenda dibujado con la misma geometría que la web (`garmentShape.ts`). */
export const Garment = memo(function Garment({ garment, collar, sleeve, fabricName, colorHex, designName }: GarmentLook) {
  const tone = fabricTone(fabricName, colorHex)
  const shape = garmentShape(garment, false)
  const arm = sleeveShape(sleeve)
  const armBox = pathBox(arm.path)
  const traditional = garment === 'Guayabera tradicional'
  const spot = designName ? motifSpot('left', false) : undefined
  const bottom = (garment === 'Guayamisa' ? shape.hemCenter : shape.hemSide) - 7
  const seam = { stroke: tone.line, strokeWidth: 0.65, strokeDasharray: '1.55 1.25', strokeOpacity: 0.72 }

  return <Svg width="100%" height="100%" viewBox="20 6 260 288" fill="none" strokeLinejoin="round" strokeLinecap="round"
    accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    <Defs>
      <ClipPath id="body"><Path d={shape.body} /></ClipPath>
      <LinearGradient id="torso" x1="0" y1="0" x2="1" y2="0">
        <Stop offset="0" stopColor={tone.line} /><Stop offset="0.14" stopColor={tone.fill} />
        <Stop offset="0.88" stopColor={tone.fill} /><Stop offset="1" stopColor={tone.line} />
      </LinearGradient>
      {/* Android no deforma el degradado con la caja de la pieza, como sí hace el navegador; aquí se indica a mano. */}
      <LinearGradient id="arm" x1={0} y1={0} x2={1} y2={0.55} gradientUnits="userSpaceOnUse"
        gradientTransform={[armBox.width, 0, 0, armBox.height, armBox.x, armBox.y]}>
        <Stop offset="0" stopColor={tone.line} /><Stop offset="0.34" stopColor={tone.fill} />
        <Stop offset="0.68" stopColor={tone.fill} /><Stop offset="1" stopColor={tone.line} />
      </LinearGradient>
      <LinearGradient id="raised" x1="0" y1="0" x2="0" y2="1">
        <Stop offset="0" stopColor={tone.fill} /><Stop offset="0.72" stopColor={tone.fill} /><Stop offset="1" stopColor={tone.line} />
      </LinearGradient>
      <Pattern id="slub" width={16} height={11} patternUnits="userSpaceOnUse">
        <Path d="M1 2h7M10 5h5M3 9h3M12 1h2M4 1v5M10 6v4M14 7v3" stroke={tone.line} strokeOpacity={0.2} strokeWidth={0.48} />
      </Pattern>
    </Defs>
    <Ellipse cx={150} cy={286} rx={74} ry={6} fill="#1d302a" opacity={0.08} />
    <Path d="M150 36V24C150 16 158 12 163 17" stroke="#8a6a45" strokeWidth={2.6} />
    {[undefined, mirror].map((transform) => <G key={transform ?? 'left'} transform={transform}>
      <Piece d={arm.path} fill="url(#arm)" tone={tone} />
      <Piece d={arm.cuffBand} fill="url(#raised)" tone={tone} />
      <Path d="M61 70Q72 88 89 112" {...seam} />
      <Button x={arm.cuffButton[0]} y={arm.cuffButton[1]} r={1.65} />
    </G>)}
    <Path d="M128 40Q150 30 172 40L166 58H134Z" fill={tone.line} />
    <Piece d={shape.body} fill="url(#torso)" tone={tone} />
    <G clipPath="url(#body)">
      <Path d="M89 75Q115 69 143 76M157 76Q185 69 211 75" stroke={tone.line} strokeWidth={1} />
      <Path d="M98 162q18 13 26 9m77 24q-12 12-23 12m-80 33q17-8 29-3" stroke={tone.line} opacity={0.28} />
      {shape.buttons && <Path d={`M144 53H156V${shape.hemCenter}H144Z`} fill="url(#raised)" stroke={tone.line} strokeWidth={0.75} />}
      {traditional && [121, 179].map((center) => pleatPositions(center, 6, 0.3, 0.3).map((x) => <G key={`${center}-${x}`}>
        <Line x1={x} y1={79} x2={x} y2={bottom} stroke={tone.line} strokeWidth={0.9} />
        <Line x1={x + 0.9} y1={79} x2={x + 0.9} y2={bottom} stroke="#fff" strokeOpacity={0.7} strokeWidth={0.6} />
      </G>))}
    </G>
    {shape.buttons && [65, 95, 125, 155, 185, 215, 245].map((y) => <Button key={y} x={150} y={y} />)}
    {pocketAreas(traditional ? 'Cuatro bolsas' : 'Dos bolsas').map(({ x, y, width, height }) => <G key={`${x}-${y}`}>
      <Path d={`M${x} ${y}H${x + width}V${y + height - 4}l-4 4H${x + 4}l-4-4Z`} fill="url(#raised)" stroke={tone.line} strokeWidth={0.9} />
      <Path d={`M${x} ${y + 6}Q${x + width / 2} ${y + 10} ${x + width} ${y + 6}`} stroke={tone.line} strokeWidth={0.8} />
      <Button x={x + width / 2} y={y + 4.5} r={1.65} />
    </G>)}
    {collarPieces(garment, collar, false).map((d) => <Piece key={d} d={d} fill="url(#raised)" tone={tone} />)}
    {spot && designName && <G transform={`translate(${spot.x} ${spot.y})`}><Motif design={designName} /></G>}
  </Svg>
})
