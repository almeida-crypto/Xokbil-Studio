import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { enterWithGoogle } from '../lib/google'
import { AppText, Touchable } from './kit'
import { radius, space, useTheme } from './theme'

/** Acceso con Google y separador antes del formulario de correo. */
export function GoogleButton({ disabled, onError }: { disabled?: boolean; onError: (message: string) => void }) {
  const { colors } = useTheme()
  const [opening, setOpening] = useState(false)

  async function enter() {
    setOpening(true)
    onError('')
    try {
      if (!await enterWithGoogle()) onError('No se completó el acceso con Google. Intenta de nuevo o usa tu correo.')
    } catch {
      onError('No pudimos conectar con Google. Revisa tu internet e intenta de nuevo.')
    } finally {
      setOpening(false)
    }
  }

  return <View style={styles.group}>
    <Touchable accessibilityRole="button" accessibilityLabel="Continuar con Google" accessibilityState={{ disabled: disabled || opening, busy: opening }}
      disabled={disabled || opening} onPress={() => void enter()} style={[styles.button, { backgroundColor: colors.surface, borderColor: colors.borderControl }]}>
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z" />
        <Path fill="#34A853" d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z" />
        <Path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.57.38-2.29v-3.1H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z" />
        <Path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z" />
      </Svg>
      <AppText variant="strong">{opening ? 'Abriendo Google…' : 'Continuar con Google'}</AppText>
    </Touchable>
    <View style={styles.divider}>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
      <AppText variant="small" muted>o con tu correo</AppText>
      <View style={[styles.line, { backgroundColor: colors.border }]} />
    </View>
  </View>
}

const styles = StyleSheet.create({
  group: { gap: space.l },
  button: { minHeight: 52, borderWidth: 1, borderRadius: radius.m, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.m },
  divider: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  line: { flex: 1, height: StyleSheet.hairlineWidth },
})
