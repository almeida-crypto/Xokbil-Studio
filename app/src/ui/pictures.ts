// Dibujos de referencia de cada tarea, en una cuadrícula de 48 × 48. Los colores son fijos para que
// cada cosa se reconozca igual en tema claro y oscuro.
const ink = '#142B25'
const sand = '#F4E7CE'
const cream = '#FFFBF2'
const jade = '#2FA877'
const leaf = '#1F6B50'
const clay = '#D4683F'
const brick = '#A9482A'
const gold = '#EDB13C'
const blue = '#4C82BD'
const navy = '#2C5586'
const plum = '#8E57AB'
const wood = '#B98A56'
const steel = '#C5D0CB'

/** Trazo con relleno, línea o ambos. */
export type Stroke = { d: string; fill?: string; line?: string; width?: number }

const shirt = (fill: string, line: string, detail: string): Stroke[] => [
  { d: 'M17 8 8 12.5 4.5 22l6 2.6 1.5-3V41h24V21.6l1.5 3 6-2.6L40 12.5 31 8c-1.6 2.6-4 4-7 4s-5.4-1.4-7-4z', fill, line, width: 1.4 },
  { d: 'M17 8c1.6 2.6 4 4 7 4s5.4-1.4 7-4l-2.6 7.4L24 12.6l-4.4 2.8z', fill: detail },
  { d: 'M24 13v28M18.5 16.5V41M29.5 16.5V41M16 16.8V41M32 16.8V41', line: detail, width: 1.2 },
]
const person = (x: number, y: number, body: string, skin: string): Stroke[] => [
  { d: `M${x - 10} ${y + 24}v-4a10 10 0 0 1 20 0v4z`, fill: body },
  { d: `M${x - 5.5} ${y}a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0-11 0z`, fill: skin },
]
const bag: Stroke[] = [
  { d: 'M17 18v-4a7 7 0 0 1 14 0v4', line: wood, width: 2.6 },
  { d: 'M9.5 16h29l2.5 26a1.5 1.5 0 0 1-1.5 1.6h-31A1.5 1.5 0 0 1 7 42z', fill: clay },
  { d: 'M9.5 16h29l.5 5h-30z', fill: brick },
]
const sheet: Stroke[] = [
  { d: 'M10 8h28a2.5 2.5 0 0 1 2.5 2.5v31A2.5 2.5 0 0 1 38 44H10a2.5 2.5 0 0 1-2.5-2.5v-31A2.5 2.5 0 0 1 10 8z', fill: wood },
  { d: 'M11.5 12h25v28h-25z', fill: cream },
  { d: 'M18 5h12a2 2 0 0 1 2 2v5H16V7a2 2 0 0 1 2-2z', fill: ink },
]
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0-${2 * r} 0z`
const badge = (fill: string, mark: string): Stroke[] => [{ d: circle(37, 37, 8.5), fill, line: cream, width: 2 }, { d: mark, line: cream, width: 2.6 }]
const checkMark = 'm33 37.2 2.8 2.8 5.2-5.4'

export const pictures = {
  venta: [...bag, { d: 'M18 26c0 4 2.6 6.5 6 6.5s6-2.5 6-6.5', line: cream, width: 2.4 }],
  pedido: [...sheet, { d: 'M16 19h16M16 25h16M16 31h9', line: steel, width: 2.6 }, { d: circle(16.4, 19, 1.8), fill: jade }, { d: circle(16.4, 25, 1.8), fill: jade }, { d: circle(16.4, 31, 1.8), fill: gold }],
  nuevo: [...shirt(sand, leaf, jade), ...badge(jade, 'M37 32.6v8.8M32.6 37h8.8')],
  prenda: shirt(cream, navy, blue),
  maquina: [
    { d: 'M5 38h38v5a1.5 1.5 0 0 1-1.5 1.5h-35A1.5 1.5 0 0 1 5 43z', fill: wood },
    { d: 'M8 10h27a6 6 0 0 1 6 6v22H30V22H17v8H9v-8a4 4 0 0 1-3-4v-5a3 3 0 0 1 2-3z', fill: leaf },
    { d: 'M13 30v8', line: steel, width: 2 }, { d: circle(41, 18, 4), fill: gold }, { d: 'M15 10V5M12 5h6', line: clay, width: 3 },
    { d: 'M20 16h9', line: sand, width: 2.4 },
  ],
  clientes: [...person(33, 14, gold, '#C98B5E'), ...person(18, 17, jade, '#E3AE82')],
  mensaje: [
    { d: 'M7 9h34a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H23l-9 8v-8H7a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z', fill: blue },
    { d: 'M24 30s-8.5-4.4-8.5-10a4.5 4.5 0 0 1 8.5-2.2A4.5 4.5 0 0 1 32.5 20c0 5.6-8.5 10-8.5 10z', fill: cream },
  ],
  caja: [
    { d: 'M5 18 24 9l19 9-19 9z', fill: '#8F6636' }, { d: 'M12 16.5 24 11l12 5.5-12 6z', fill: cream },
    { d: 'M5 18v18l19 9V27z', fill: wood }, { d: 'M43 18v18l-19 9V27z', fill: '#A27443' }, { d: 'M10 28.5l7 3.3', line: cream, width: 2.6 },
  ],
  ticket: [
    { d: 'M10 4h28v40l-4.7-3-4.7 3-4.6-3-4.7 3-4.6-3L10 44z', fill: cream, line: steel, width: 1.4 },
    { d: 'M16 12h16M16 18h16M16 24h8', line: steel, width: 2.6 }, { d: circle(30, 30, 6.5), fill: gold }, { d: 'M30 26.5v7M32 28h-3a1.1 1.1 0 0 0 0 2.2h2a1.1 1.1 0 0 1 0 2.2h-3', line: ink, width: 1.4 },
  ],
  tienda: [
    { d: 'M8 20h32v23H8z', fill: cream, line: steel, width: 1.2 }, { d: 'M27 27h8v16h-8z', fill: leaf }, { d: 'M12 27h11v9H12z', fill: '#BFDDF0' },
    { d: 'M7 6h34l4 12a4.2 4.2 0 0 1-8.4 0 4.2 4.2 0 0 1-8.4 0 4.2 4.2 0 0 1-8.4 0 4.2 4.2 0 0 1-8.4 0 4.2 4.2 0 0 1-8.4 0z', fill: clay },
    { d: 'M14.5 6h6.3l-1 12a4.2 4.2 0 0 1-8.4 0zM27.2 6h6.3l3.1 12a4.2 4.2 0 0 1-8.4 0z', fill: cream },
  ],
  etiqueta: [
    { d: 'M4 14h30l10 10-10 10H4a1 1 0 0 1-1-1V15a1 1 0 0 1 1-1z', fill: gold }, { d: circle(36, 24, 2.2), fill: ink },
    { d: 'M7 18h23v12H7z', fill: cream }, { d: 'M10 20v8M13 20v8M17 20v8M20 20v8M24 20v8M27 20v8', line: ink, width: 1.8 },
  ],
  dinero: [
    { d: 'M4 12h36v21H4z', fill: jade }, { d: 'M8 17h36v21H8z', fill: leaf }, { d: circle(26, 27.5, 6), fill: sand },
    { d: 'M26 24v7M28 25.5h-3a1.1 1.1 0 0 0 0 2.2h2a1.1 1.1 0 0 1 0 2.2h-3', line: leaf, width: 1.4 },
  ],
  cobrar: [
    { d: circle(20, 22, 15), fill: gold }, { d: circle(20, 22, 11.5), line: brick, width: 1.2 },
    { d: 'M20 14.5v15M24.5 17.5h-6.2a2.6 2.6 0 0 0 0 5.2h3.6a2.6 2.6 0 0 1 0 5.2H15.5', line: brick, width: 2.2 },
    ...badge(clay, 'M37 32v5.3l3.3 2'),
  ],
  espera: [{ d: circle(24, 25, 18), fill: gold }, { d: circle(24, 25, 13.5), fill: cream }, { d: 'M24 16.5V25l6 4', line: ink, width: 2.8 }],
  tijeras: [
    { d: 'M15 6l12.5 22M33 6 20.5 28', line: steel, width: 5 }, { d: circle(16, 35, 6), line: blue, width: 4 }, { d: circle(32, 35, 6), line: blue, width: 4 }, { d: circle(24, 22, 1.8), fill: ink },
  ],
  bordado: [
    { d: circle(24, 26, 18), fill: wood }, { d: circle(24, 26, 14.5), fill: cream }, { d: 'M20 4h8v6h-8z', fill: gold },
    { d: `${circle(24, 20, 3.6)}${circle(24, 32, 3.6)}${circle(18, 26, 3.6)}${circle(30, 26, 3.6)}`, fill: plum }, { d: circle(24, 26, 2.8), fill: gold },
  ],
  lista: [...shirt(cream, leaf, jade), ...badge(jade, checkMark)],
  entregada: [...bag, ...badge(jade, checkMark)],
  tela: [
    { d: 'M8 12h26v28a4 4 0 0 1-4 4H12a4 4 0 0 1-4-4z', fill: blue }, { d: 'M14 20h14M14 27h14M14 34h14', line: '#9FC4E8', width: 2 },
    { d: 'M34 12a5 5 0 0 1 0 0h2a5 5 0 0 0 0-8H12a4 4 0 0 0-4 4v4z', fill: navy },
  ],
  hilo: [
    { d: 'M12 5h24v7H12zM12 36h24v7H12z', fill: wood }, { d: 'M14.5 12h19v24h-19z', fill: clay },
    { d: 'M14.5 17l19-3M14.5 23l19-3M14.5 29l19-3M14.5 35l19-3', line: brick, width: 1.5 }, { d: 'M33.5 33c7 1 9-3 8-8', line: clay, width: 2 },
  ],
  medidas: [
    { d: circle(20, 20, 15), fill: gold }, { d: circle(20, 20, 6), fill: cream }, { d: 'M20 35h22v8H16v-8z', fill: gold },
    { d: 'M24 35v4M29 35v4M34 35v4M39 35v4', line: ink, width: 1.6 },
  ],
  alerta: [{ d: 'M21 7a3.5 3.5 0 0 1 6 0l17 30a3.5 3.5 0 0 1-3 5.2H7A3.5 3.5 0 0 1 4 37z', fill: gold }, { d: 'M24 18v11M24 35.5v.1', line: ink, width: 3.6 }],
  vacio: [{ d: 'M24 13v-1.5a4 4 0 1 1 4 4c-2.5 0-4 1-4 3.5', line: steel, width: 2.6 }, { d: 'M24 19 5 33.5A2.5 2.5 0 0 0 6.5 38h35a2.5 2.5 0 0 0 1.5-4.5z', line: wood, width: 3.2 }],
  sinRed: [{ d: 'M14 37a9 9 0 0 1-1-18 12 12 0 0 1 23-1 9.5 9.5 0 0 1 0 19z', fill: steel }, { d: 'M10 8l28 34', line: clay, width: 3.6 }],
  sol: [{ d: circle(24, 24, 9), fill: gold }, { d: 'M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M37.4 10.6l-3.5 3.5M14.1 33.9l-3.5 3.5', line: gold, width: 3 }],
  luna: [{ d: 'M31 6.5A18 18 0 1 0 42 30 15 15 0 0 1 31 6.5z', fill: '#8FA8D8' }, { d: `${circle(37, 13, 1.6)}${circle(42, 20, 1.2)}`, fill: gold }],
  celular: [{ d: 'M15 4h18a3 3 0 0 1 3 3v34a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z', fill: ink, line: steel, width: 1.4 }, { d: 'M15 9h9v28h-9z', fill: cream }, { d: 'M24 9h9v28h-9z', fill: '#3A4E48' }, { d: 'M22 40.5h4', line: steel, width: 1.8 }],
} satisfies Record<string, Stroke[]>
export type PictureName = keyof typeof pictures

/** Dibujo de cada etapa de producción. */
export const stagePictures: Record<string, PictureName> = {
  Pendiente: 'espera', 'En corte': 'tijeras', 'En bordado': 'bordado', 'En armado': 'maquina', 'Listo para entrega': 'lista', Entregado: 'entregada',
}
