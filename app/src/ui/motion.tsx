import { useEffect, useRef, useState, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import Animated, {
  FadeInDown, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming,
} from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { AppText } from './kit'
import { useTheme } from './theme'

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** Entrada en cascada. Solo la primera pantalla de una lista se anima; al bajar, los renglones ya están ahí. */
export function Appear({ index = 0, style, children }: { index?: number; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  return <Animated.View style={style} entering={index < 9 ? FadeInDown.delay(index * 45).duration(300) : undefined}>{children}</Animated.View>
}

/** Número que sube hasta su valor. Al actualizarse, cuenta desde el anterior. */
export function Counter({ value, format = String, ...rest }: TextProps & { value: number; format?: (value: number) => string } & Pick<Parameters<typeof AppText>[0], 'variant' | 'color'>) {
  const still = useReducedMotion()
  const [shown, setShown] = useState(still ? value : 0)
  const from = useRef(shown)
  useEffect(() => {
    if (still || from.current === value) { from.current = value; setShown(value); return }
    const start = from.current
    const began = Date.now()
    let frame = requestAnimationFrame(function step() {
      const progress = Math.min(1, (Date.now() - began) / 700)
      const next = progress === 1 ? value : Math.round(start + (value - start) * (1 - (1 - progress) ** 3))
      from.current = next
      setShown(next)
      if (progress < 1) frame = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(frame)
  }, [value, still])
  return <AppText {...rest}>{format(shown)}</AppText>
}

/** Barra que se llena hasta la parte indicada (de 0 a 1). */
export function Progress({ share, color, label }: { share: number; color: string; label: string }) {
  const { colors } = useTheme()
  const still = useReducedMotion()
  const amount = useSharedValue(0)
  useEffect(() => { amount.value = still ? share : withDelay(120, withTiming(share, { duration: 650 })) }, [amount, share, still])
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, Math.min(1, amount.value)) * 100}%` }))
  return <View accessible accessibilityLabel={label} style={[styles.track, { backgroundColor: colors.surfaceMuted, borderColor: colors.border }]}>
    <Animated.View style={[styles.fill, { backgroundColor: color }, fill]} />
  </View>
}

/** Palomita que se dibuja al terminar una venta, un abono o un pedido. */
export function DoneMark({ size = 92 }: { size?: number }) {
  const { colors } = useTheme()
  const still = useReducedMotion()
  const scale = useSharedValue(still ? 1 : 0.4)
  const drawn = useSharedValue(still ? 1 : 0)
  useEffect(() => {
    if (still) return
    scale.value = withSpring(1, { damping: 11, stiffness: 180 })
    drawn.value = withDelay(180, withTiming(1, { duration: 380 }))
  }, [scale, drawn, still])
  const circle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  const mark = useAnimatedProps(() => ({ strokeDashoffset: 34 * (1 - drawn.value) }))
  return <Animated.View importantForAccessibility="no-hide-descendants"
    style={[styles.done, { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.action }, circle]}>
    <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 32 32" fill="none">
      <AnimatedPath animatedProps={mark} d="m6 17 7 7L27 8.5" stroke={colors.onAction} strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="34 34" />
    </Svg>
  </Animated.View>
}

const styles = StyleSheet.create({
  track: { height: 14, borderRadius: 7, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 7 },
  done: { alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
})
