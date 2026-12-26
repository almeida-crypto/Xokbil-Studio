import { StyleSheet, View } from 'react-native'
import { setTheme, useThemeChoice, type ThemeChoice } from '../lib/appearance'
import { AppText, Touchable } from './kit'
import { Picture, type PictureName } from './Picture'
import { radius, space, useTheme } from './theme'

const options: { value: ThemeChoice; label: string; picture: PictureName }[] = [
  { value: 'light', label: 'Claro', picture: 'sol' }, { value: 'dark', label: 'Oscuro', picture: 'luna' }, { value: 'auto', label: 'Automático', picture: 'celular' },
]

/** Tema claro, oscuro o el mismo del celular. */
export function ThemePicker() {
  const { colors } = useTheme()
  const choice = useThemeChoice()
  return <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Tema de la app">
    {options.map(({ value, label, picture }) => {
      const selected = choice === value
      return <View key={value} style={styles.option}>
        <Touchable accessibilityRole="radio" accessibilityLabel={`Tema ${label.toLowerCase()}`} accessibilityState={{ checked: selected }} onPress={() => setTheme(value)}
          style={[styles.tile, { backgroundColor: selected ? colors.rowSelected : colors.surfaceMuted, borderColor: selected ? colors.action : colors.border }]}>
          <Picture name={picture} size={38} />
          <AppText variant="small" numberOfLines={1} adjustsFontSizeToFit style={{ fontWeight: selected ? '700' : '500' }}>{label}</AppText>
        </Touchable>
      </View>
    })}
  </View>
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.s },
  option: { flex: 1 },
  tile: { alignItems: 'center', gap: space.s, borderWidth: 2, borderRadius: radius.m, paddingVertical: space.m, paddingHorizontal: space.xs },
})
