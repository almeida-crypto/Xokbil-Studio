import Svg, { Path } from 'react-native-svg'

// Los mismos trazos que la web (front/src/ui/visuals.tsx).
const paths = {
  search: 'M10.7 16.8a6.1 6.1 0 1 0 0-12.2 6.1 6.1 0 0 0 0 12.2z M15 15l5.1 5.1',
  pin: 'M18.5 9.7c0 4.6-6.5 10.1-6.5 10.1S5.5 14.3 5.5 9.7a6.5 6.5 0 0 1 13 0z M12 12a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6z',
  calendar: 'M5.4 5.3h13.2a1.4 1.4 0 0 1 1.4 1.4v12a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 18.7v-12a1.4 1.4 0 0 1 1.4-1.4z M7.7 3.6v3.3m8.6-3.3v3.3 M4.3 9.5h15.4 M8 13.2h2m4 0h2m-8 3h2',
  star: 'M12 3.8l2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z',
  share: 'M17.5 7.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M6.5 14.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M17.5 21.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z M8.7 13.2l6.6 3.9 M15.3 6.3l-6.6 3.9',
  people: 'M8.8 11.4a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4z M3.5 19v-1.3a4.3 4.3 0 0 1 4.3-4.3h2a4.3 4.3 0 0 1 4.3 4.3V19z M15.8 5.6a2.9 2.9 0 0 1 0 5.7 M16.2 13.7a4.3 4.3 0 0 1 4.3 4.3v1',
  tag: 'M3.5 4.2h8.8l8.2 8.2a1.3 1.3 0 0 1 0 1.8l-6.3 6.3a1.3 1.3 0 0 1-1.8 0l-8.9-8.9z M8 9a1.4 1.4 0 1 0 0-2.8A1.4 1.4 0 0 0 8 9z',
  back: 'M14.5 5.5 8 12l6.5 6.5',
} as const
export type IconName = keyof typeof paths

export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" accessibilityElementsHidden importantForAccessibility="no">
    <Path d={paths[name]} stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
}
