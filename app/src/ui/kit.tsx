import { type ReactNode } from 'react'
import { Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSpring, withTiming } from 'react-native-reanimated'
import { useEffect } from 'react'
import { Icon, type IconName } from './Icon'
import { Picture, type PictureName } from './Picture'
import { displayFont, radius, space, useTheme } from './theme'

const variants = {
  display: { fontFamily: displayFont, fontSize: 30, lineHeight: 36 },
  title: { fontFamily: displayFont, fontSize: 22, lineHeight: 28 },
  strong: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
} as const

export function AppText({ variant = 'body', muted, color, style, ...rest }: TextProps & {
  variant?: keyof typeof variants; muted?: boolean; color?: string
}) {
  const { colors } = useTheme()
  return <Text {...rest} style={[variants[variant], { color: color ?? (muted ? colors.muted : colors.text) }, style]} />
}

/** Superficie que se hunde un poco al tocarla, como las tarjetas de una app nativa. */
export function Touchable({ children, style, ...rest }: Omit<PressableProps, 'style' | 'children'> & {
  children: ReactNode; style?: StyleProp<ViewStyle>
}) {
  const scale = useSharedValue(1)
  const still = useReducedMotion()
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))
  return <Pressable {...rest}
    onPressIn={() => { if (!still) scale.value = withTiming(0.97, { duration: 90 }) }}
    onPressOut={() => { scale.value = withSpring(1, { damping: 18, stiffness: 320 }) }}>
    <Animated.View style={[style, animated]}>{children}</Animated.View>
  </Pressable>
}

export function Button({ label, icon, kind = 'primary', disabled, busy, onPress }: {
  label: string; icon?: IconName; kind?: 'primary' | 'secondary'; disabled?: boolean; busy?: boolean; onPress: () => void
}) {
  const { colors } = useTheme()
  const off = disabled || busy
  const color = off ? colors.disabledText : kind === 'primary' ? colors.onAction : colors.text
  return <Touchable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: off, busy }}
    disabled={off} onPress={onPress} style={[styles.button, kind === 'primary'
      ? { backgroundColor: off ? colors.disabledBg : colors.action }
      : { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderControl }]}>
    {icon && <Icon name={icon} color={color} size={20} />}
    <AppText variant="strong" color={color}>{label}</AppText>
  </Touchable>
}

export function Chip({ label, selected, soldOut, swatch, picture, disabled, onPress }: {
  label: string; selected: boolean; soldOut?: boolean; swatch?: string; picture?: PictureName; disabled?: boolean; onPress: () => void
}) {
  const { colors } = useTheme()
  return <Pressable accessibilityRole="button" accessibilityState={{ selected, disabled }} disabled={disabled} accessibilityLabel={soldOut ? `${label}, agotada` : label}
    onPress={onPress} android_ripple={{ color: colors.rowSelected }}
    style={[styles.chip, { borderColor: selected ? colors.action : colors.borderControl, backgroundColor: selected ? colors.action : colors.surface }]}>
    {picture && <View style={[styles.chipArt, selected && { backgroundColor: colors.surface }]}><Picture name={picture} size={24} /></View>}
    {swatch && <View style={[styles.swatch, { backgroundColor: swatch }]} />}
    <AppText variant="strong" color={selected ? colors.onAction : disabled ? colors.disabledText : soldOut ? colors.muted : colors.text}
      style={soldOut ? { textDecorationLine: 'line-through' } : undefined}>{label}</AppText>
  </Pressable>
}

export type TagTone = 'plain' | 'ok' | 'out' | 'wait'
export function Tag({ label, tone = 'plain' }: { label: string; tone?: TagTone }) {
  const { colors } = useTheme()
  const look = { plain: [colors.surfaceMuted, colors.text], ok: [colors.successBg, colors.success], out: [colors.errorBg, colors.error], wait: [colors.warningBg, colors.warning] }[tone]
  return <View style={[styles.tag, { backgroundColor: look[0] }]}>
    <AppText variant="small" color={look[1]} style={{ fontWeight: '600' }}>{label}</AppText>
  </View>
}

/** Bloque que late mientras llegan los datos. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme()
  const still = useReducedMotion()
  const opacity = useSharedValue(1)
  useEffect(() => {
    if (!still) opacity.value = withRepeat(withTiming(0.45, { duration: 750 }), -1, true)
  }, [opacity, still])
  const animated = useAnimatedStyle(() => ({ opacity: opacity.value }))
  return <Animated.View style={[{ backgroundColor: colors.skeletonBg, borderRadius: radius.m }, style, animated]} />
}

/** Aviso centrado para listas vacías y fallas de conexión. */
export function Message({ title, detail, picture = title === 'Sin conexión' ? 'sinRed' : 'vacio', action }: { title: string; detail?: string; picture?: PictureName; action?: { label: string; onPress: () => void } }) {
  return <View style={styles.message} accessibilityLiveRegion="polite">
    <Picture name={picture} size={92} />
    <AppText variant="title" style={styles.center}>{title}</AppText>
    {detail && <AppText muted style={styles.center}>{detail}</AppText>}
    {action && <View style={{ marginTop: space.m }}><Button kind="secondary" {...action} /></View>}
  </View>
}

const styles = StyleSheet.create({
  button: { minHeight: 52, borderRadius: radius.m, paddingHorizontal: space.l, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s },
  chipArt: { width: 32, height: 32, borderRadius: 16, marginLeft: -space.s, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 48, minWidth: 52, borderRadius: radius.l, borderWidth: 1, paddingHorizontal: space.l, flexDirection: 'row', gap: space.s, alignItems: 'center', justifyContent: 'center' },
  swatch: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#728379' },
  tag: { borderRadius: radius.s, paddingHorizontal: 10, paddingVertical: 4 },
  message: { alignItems: 'center', gap: space.s, padding: space.xxl },
  center: { textAlign: 'center' },
})
