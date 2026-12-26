import { useColorScheme } from 'react-native'

// Mismos valores que los tokens de front/src/styles.css; front/tests/appTheme.test.ts avisa si se separan.
export const palettes = {
  light: {
    bg: '#F6F4EF', surface: '#FFFFFF', surfaceMuted: '#F0F2EE', rowSelected: '#E0EEE5', border: '#CFD8D0', borderControl: '#728379',
    text: '#1D302A', muted: '#52645B', action: '#2B6350', actionPressed: '#1A4334', onAction: '#FFFFFF',
    success: '#24573C', successBg: '#E1F1E7', error: '#96372E', errorBg: '#FBE8E4', previewBg: '#F8F3E7', skeletonBg: '#DDE4DD',
    disabledBg: '#E4E7E3', disabledText: '#536058',
    warning: '#704800', warningBg: '#FFF1C9', pendingBg: '#FFF1C9', pendingText: '#704800', cuttingBg: '#E8EFF8', cuttingText: '#2F4E7A',
    embroideryBg: '#F0E8F6', embroideryText: '#633475', assemblyBg: '#F9E8DC', assemblyText: '#783E23', readyBg: '#E1F1E7', readyText: '#24573C', deliveredBg: '#E7ECE8', deliveredText: '#3B5144',
  },
  dark: {
    bg: '#0C0E0F', surface: '#131618', surfaceMuted: '#171A1D', rowSelected: '#10302A', border: '#262B30', borderControl: '#5E6872',
    text: '#F2F4F3', muted: '#A1AAB1', action: '#3DDC97', actionPressed: '#2BC584', onAction: '#05291B',
    success: '#6EE7A8', successBg: '#0F2A1F', error: '#FF8A80', errorBg: '#351716', previewBg: '#171B1E', skeletonBg: '#22272B',
    disabledBg: '#1E2226', disabledText: '#8C959D',
    warning: '#F5C451', warningBg: '#2E2410', pendingBg: '#2E2410', pendingText: '#F5C451', cuttingBg: '#13243A', cuttingText: '#8EC1FF',
    embroideryBg: '#2A1838', embroideryText: '#D7AEFB', assemblyBg: '#35190F', assemblyText: '#FFB38A', readyBg: '#0F2A1F', readyText: '#6EE7A8', deliveredBg: '#1E2328', deliveredText: '#C2CAD0',
  },
} as const

/** Colores de marca, iguales en los dos temas. */
export const brand = { forest: '#142B25', sand: '#F4E7CE', jade: '#3DDC97' } as const
export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32 } as const
export const radius = { s: 10, m: 16, l: 24 } as const
export const displayFont = 'Fraunces_700Bold'

export type Palette = { [Key in keyof typeof palettes.light]: string }

/** Fondo y texto de cada etapa de producción. */
export function stageColors(colors: Palette, stage: string): [string, string] {
  switch (stage) {
    case 'En corte': return [colors.cuttingBg, colors.cuttingText]
    case 'En bordado': return [colors.embroideryBg, colors.embroideryText]
    case 'En armado': return [colors.assemblyBg, colors.assemblyText]
    case 'Listo para entrega': return [colors.readyBg, colors.readyText]
    case 'Entregado': return [colors.deliveredBg, colors.deliveredText]
    default: return [colors.pendingBg, colors.pendingText]
  }
}

export function useTheme(): { colors: Palette; dark: boolean } {
  const dark = useColorScheme() === 'dark'
  return { colors: palettes[dark ? 'dark' : 'light'], dark }
}
