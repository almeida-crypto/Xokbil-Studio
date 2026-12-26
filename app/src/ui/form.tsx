import { DateTimePickerAndroid } from '@react-native-community/datetimepicker'
import { useState, type ComponentRef, type ReactNode, type Ref } from 'react'
import {
  KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Switch, TextInput, View, type TextInputProps,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { cleanOtpCode } from '../../../front/src/domain/account'
import { formatDay } from '../../../front/src/lib/format'
import { Icon } from './Icon'
import { AppText, Chip, Touchable } from './kit'
import { PictureTile, type PictureName } from './Picture'
import { radius, space, useTheme } from './theme'

/** Página que se desplaza, deja libre el teclado y puede tener acciones fijas abajo. */
export function Page({ children, footer, top }: { children: ReactNode; footer?: ReactNode; top?: boolean }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return <KeyboardAvoidingView behavior="padding" style={styles.fill}>
    <ScrollView contentContainerStyle={[styles.page, { paddingTop: top ? insets.top + space.xl : space.s, paddingBottom: footer ? space.xl : insets.bottom + space.xxl }]}
      keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
    {footer && <View style={[styles.footer, { paddingBottom: insets.bottom + space.m, backgroundColor: colors.surface, borderTopColor: colors.border }]}>{footer}</View>}
  </KeyboardAvoidingView>
}

export function Card({ title, picture, children }: { title?: string; picture?: PictureName; children: ReactNode }) {
  const { colors } = useTheme()
  return <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
    {title && <View style={styles.cardTitle}>
      {picture && <PictureTile name={picture} size={44} />}
      <AppText variant="title" accessibilityRole="header" style={styles.fill}>{title}</AppText>
    </View>}
    {children}
  </View>
}

export function Field({ label, hint, error, secure, inputRef, style, ...rest }: TextInputProps & {
  label: string; hint?: string; error?: string; secure?: boolean; inputRef?: Ref<ComponentRef<typeof TextInput>>
}) {
  const { colors } = useTheme()
  const [shown, setShown] = useState(false)
  return <View style={styles.group}>
    <View style={styles.between}>
      <AppText variant="strong" style={styles.shrink}>{label}</AppText>
      {secure && <Pressable accessibilityRole="button" accessibilityLabel={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'} hitSlop={14} onPress={() => setShown((value) => !value)}>
        <AppText variant="small" color={colors.action} style={styles.bold}>{shown ? 'Ocultar' : 'Mostrar'}</AppText>
      </Pressable>}
    </View>
    <TextInput ref={inputRef} accessibilityLabel={label} accessibilityHint={hint} placeholderTextColor={colors.muted} {...rest} secureTextEntry={secure && !shown}
      style={[styles.input, rest.multiline && styles.multiline, {
        color: rest.editable === false ? colors.disabledText : colors.text, borderColor: error ? colors.error : colors.borderControl, backgroundColor: colors.surface,
      }, style]} />
    {hint && <AppText variant="small" muted>{hint}</AppText>}
    {error && <AppText variant="small" color={colors.error} accessibilityLiveRegion="polite">{error}</AppText>}
  </View>
}

/** Código de 6 dígitos que llega por correo. */
export function CodeField({ value, disabled, onChange }: { value: string; disabled: boolean; onChange: (value: string) => void }) {
  return <Field label="Código" value={value} onChangeText={(text) => onChange(cleanOtpCode(text))} keyboardType="number-pad" autoComplete="one-time-code"
    maxLength={8} autoFocus editable={!disabled} style={styles.code} />
}

/** Opciones que se ven todas a la vez, con muestra de color si aplica. */
export function Choices<T extends string>({ label, options, value, onChange }: {
  label: string; value: T | ''; onChange: (value: T) => void; options: readonly { value: T; label: string; color?: string }[]
}) {
  return <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={label}>
    <AppText variant="strong">{label}</AppText>
    <View style={styles.wrap}>
      {options.map((option) => <Chip key={option.value} label={option.label} swatch={option.color} selected={value === option.value} onPress={() => onChange(option.value)} />)}
    </View>
  </View>
}

export const plain = <T extends string>(values: readonly T[]) => values.map((value) => ({ value, label: value }))

export function Toggle({ label, detail, value, disabled, onChange }: {
  label: string; detail?: string; value: boolean; disabled?: boolean; onChange: (value: boolean) => void
}) {
  const { colors } = useTheme()
  return <Pressable accessibilityRole="switch" accessibilityState={{ checked: value, disabled }} accessibilityLabel={label} accessibilityHint={detail}
    disabled={disabled} onPress={() => onChange(!value)} style={styles.toggle}>
    <View style={styles.fill}>
      <AppText variant="strong" color={disabled ? colors.disabledText : undefined}>{label}</AppText>
      {detail && <AppText variant="small" muted>{detail}</AppText>}
    </View>
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Switch value={value} disabled={disabled} thumbColor={value ? colors.onAction : colors.surface} trackColor={{ true: colors.action, false: colors.borderControl }} />
    </View>
  </Pressable>
}

export function Notice({ text, tone = 'error' }: { text: string; tone?: 'error' | 'ok' | 'info' }) {
  const { colors } = useTheme()
  if (!text) return null
  const [background, color] = tone === 'error' ? [colors.errorBg, colors.error] : tone === 'ok' ? [colors.successBg, colors.success] : [colors.surfaceMuted, colors.text]
  return <View accessibilityRole={tone === 'error' ? 'alert' : undefined} accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
    style={[styles.notice, { backgroundColor: background }]}><AppText color={color}>{text}</AppText></View>
}

/** Datos en pares: nombre y valor. */
export function Facts({ items }: { items: readonly (readonly [string, string | undefined | false])[] }) {
  const { colors } = useTheme()
  return <View>{items.filter((item): item is readonly [string, string] => Boolean(item[1])).map(([label, value], index) =>
    <View key={label} accessible accessibilityLabel={`${label}: ${value}`} style={[styles.fact, { borderTopColor: colors.border, borderTopWidth: index ? StyleSheet.hairlineWidth : 0 }]}>
      <AppText muted style={styles.factLabel}>{label}</AppText><AppText style={styles.fill}>{value}</AppText>
    </View>)}</View>
}

/** Pestañas dentro de una pantalla. */
export function Segments<T extends string>({ options, value, onChange }: {
  options: readonly { value: T; label: string; picture?: PictureName }[]; value: T; onChange: (value: T) => void
}) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.segments} contentContainerStyle={styles.segmentsContent}>
    {options.map((option) => <Chip key={option.value} label={option.label} picture={option.picture} selected={value === option.value} onPress={() => onChange(option.value)} />)}
  </ScrollView>
}

export function SearchBox({ value, onChange, label, onSubmit }: { value: string; onChange: (value: string) => void; label: string; onSubmit?: () => void }) {
  const { colors } = useTheme()
  return <View style={[styles.search, { backgroundColor: colors.surface, borderColor: colors.borderControl }]}>
    <Icon name="search" color={colors.muted} />
    <TextInput value={value} onChangeText={onChange} placeholder={label} accessibilityLabel={label} placeholderTextColor={colors.muted}
      autoCorrect={false} returnKeyType="search" onSubmitEditing={onSubmit} style={[styles.searchInput, { color: colors.text }]} />
    {value !== '' && <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsqueda" hitSlop={14} onPress={() => onChange('')}>
      <Icon name="close" color={colors.muted} size={20} />
    </Pressable>}
  </View>
}

/** Menos y más, con objetivos cómodos para el dedo. */
export function Stepper({ label, value, min = 0, max = 500, onChange }: {
  label: string; value: number; min?: number; max?: number; onChange: (value: number) => void
}) {
  const { colors } = useTheme()
  const button = (name: 'minus' | 'plus', next: number, action: string) => {
    const off = next < min || next > max
    return <Pressable accessibilityRole="button" accessibilityLabel={`${action}: ${label}`} accessibilityState={{ disabled: off }} disabled={off}
      android_ripple={{ color: colors.rowSelected, borderless: true }} onPress={() => onChange(next)} style={[styles.step, { borderColor: off ? colors.border : colors.borderControl }]}>
      <Icon name={name} size={20} color={off ? colors.disabledText : colors.text} />
    </Pressable>
  }
  return <View style={styles.stepper}>
    {button('minus', value - 1, 'Quitar una')}
    <AppText variant="strong" style={styles.stepValue} accessibilityLiveRegion="polite" accessibilityLabel={`${label}: ${value}`}>{value}</AppText>
    {button('plus', value + 1, 'Agregar una')}
  </View>
}

/** Elige una fecha con el calendario del celular. */
export function DateField({ label, value, min, onChange }: { label: string; value: string; min: string; onChange: (iso: string) => void }) {
  const { colors } = useTheme()
  const noon = (iso: string) => new Date(`${iso}T12:00:00`)
  const open = () => DateTimePickerAndroid.open({
    value: noon(value || min), minimumDate: noon(min), mode: 'date',
    onValueChange: (_event, date) => {
      const two = (part: number) => String(part).padStart(2, '0')
      onChange(`${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`)
    },
  })
  return <View style={styles.group}>
    <AppText variant="strong">{label}</AppText>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value ? formatDay(value) : 'sin elegir'}`} onPress={open}
      style={[styles.input, styles.date, { borderColor: colors.borderControl, backgroundColor: colors.surface }]}>
      <AppText muted={!value} style={styles.fill}>{value ? formatDay(value) : 'Elegir fecha'}</AppText>
      <Icon name="calendar" color={colors.muted} />
    </Pressable>
  </View>
}

/** Panel que sube desde abajo para elegir o completar algo sin salir de la pantalla. */
export function Sheet({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  return <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
    <KeyboardAvoidingView behavior="padding" style={styles.sheetArea}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" style={styles.backdrop} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.bg }]}>
        <View style={styles.sheetTop}>
          <AppText variant="title" accessibilityRole="header" style={styles.fill}>{title}</AppText>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" hitSlop={8} onPress={onClose} style={styles.close}><Icon name="close" color={colors.text} /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.sheetBody, { paddingBottom: insets.bottom + space.xl }]}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>
}

/** Renglón que abre otra pantalla. */
export function LinkRow({ label, detail, value, icon, picture, tone, onPress }: {
  label: string; detail?: string; value?: string; icon?: Parameters<typeof Icon>[0]['name']; picture?: PictureName; tone?: string; onPress: () => void
}) {
  const { colors } = useTheme()
  return <Touchable accessibilityRole="button" accessibilityLabel={[label, value, detail].filter(Boolean).join(', ')} onPress={onPress}
    style={styles.linkRow}>
    {picture && <PictureTile name={picture} size={44} />}
    {icon && <View style={[styles.linkIcon, { backgroundColor: colors.rowSelected }]}><Icon name={icon} color={colors.action} /></View>}
    <View style={styles.fill}>
      <AppText variant="strong">{label}</AppText>
      {detail && <AppText variant="small" muted>{detail}</AppText>}
    </View>
    {value && <AppText variant="strong" color={tone ?? colors.action} style={styles.linkValue}>{value}</AppText>}
    <Icon name="chevron" color={colors.muted} size={20} />
  </Touchable>
}

/** Dos o más botones en una misma fila, que bajan de renglón si no caben. */
export function Actions({ children }: { children: ReactNode }) {
  return <View style={styles.actions}>{children}</View>
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  bold: { fontWeight: '600' },
  page: { padding: space.l, gap: space.l },
  footer: { paddingHorizontal: space.l, paddingTop: space.m, gap: space.s, borderTopWidth: StyleSheet.hairlineWidth },
  card: { borderWidth: 1, borderRadius: radius.m, padding: space.l, gap: space.m },
  cardTitle: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  group: { gap: space.s },
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space.m },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.l, fontSize: 16 },
  multiline: { minHeight: 92, paddingVertical: space.m, textAlignVertical: 'top' },
  code: { fontSize: 26, letterSpacing: 10, textAlign: 'center', fontWeight: '600' },
  date: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  toggle: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.m },
  notice: { borderRadius: radius.m, padding: space.m },
  fact: { flexDirection: 'row', gap: space.m, paddingVertical: 10 },
  factLabel: { width: 104 },
  segments: { flexGrow: 0 },
  segmentsContent: { gap: space.s, paddingHorizontal: space.l, paddingVertical: space.xs },
  search: { flexDirection: 'row', alignItems: 'center', gap: space.s, borderWidth: 1, borderRadius: radius.m, paddingHorizontal: space.m },
  searchInput: { flex: 1, minHeight: 50, fontSize: 16, paddingVertical: 0 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  step: { width: 46, height: 46, borderRadius: 23, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 36, textAlign: 'center' },
  sheetArea: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: { maxHeight: '88%', borderTopLeftRadius: radius.l, borderTopRightRadius: radius.l },
  sheetTop: { flexDirection: 'row', alignItems: 'center', paddingLeft: space.l, paddingRight: space.s, paddingTop: space.m },
  close: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sheetBody: { padding: space.l, paddingTop: space.s, gap: space.l },
  linkRow: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: space.m, paddingVertical: space.xs },
  linkIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  linkValue: { textAlign: 'right' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
})
