import { EMBLEM_CELLS, EMBLEM_RADIUS, type EmblemCell, type EmblemCellKind, type StitchPose } from '../domain/emblem'

const kinds: readonly EmblemCellKind[] = ['band', 'petal', 'core']
const size = EMBLEM_RADIUS * 2 + 1
/** Más densidad no se nota en cuadritos y sí cuesta en celulares. */
const maxDensity = 2

/**
 * Dibuja el emblema en un lienzo. Animar 337 elementos SVG obliga al navegador a recalcular cada uno
 * en cada cuadro; aquí todo es un solo elemento. Los colores salen de las variables --emblem-*.
 */
export function createEmblemPainter(canvas: HTMLCanvasElement, initial: (cell: EmblemCell) => StitchPose) {
  const context = canvas.getContext('2d')
  let pose = initial
  let colors: Record<EmblemCellKind, string> | null = null

  function readColors() {
    const style = getComputedStyle(canvas)
    colors = {
      band: style.getPropertyValue('--emblem-band').trim(),
      petal: style.getPropertyValue('--emblem-petal').trim(),
      core: style.getPropertyValue('--emblem-core').trim(),
    }
  }

  function fit() {
    const side = Math.max(1, Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, maxDensity)))
    if (canvas.width === side && canvas.height === side) return
    canvas.width = side
    canvas.height = side
  }

  function paint(next = pose) {
    pose = next
    if (!context || !colors) return
    const unit = canvas.width / size
    context.setTransform(1, 0, 0, 1, 0, 0)
    context.clearRect(0, 0, canvas.width, canvas.height)
    for (const kind of kinds) {
      context.fillStyle = colors[kind]
      for (const cell of EMBLEM_CELLS) {
        if (cell.kind !== kind) continue
        const { opacity, scale, turn } = pose(cell)
        if (opacity <= 0) continue
        const angle = turn * Math.PI / 180
        const cos = Math.cos(angle) * scale * unit
        const sin = Math.sin(angle) * scale * unit
        context.globalAlpha = opacity
        context.setTransform(cos, sin, -sin, cos, (cell.x + size / 2) * unit, (cell.y + size / 2) * unit)
        context.fillRect(-0.52, -0.52, 1.04, 1.04)
      }
    }
  }

  function refresh() {
    readColors()
    fit()
    paint()
  }

  refresh()
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(refresh) : null
  resize?.observe(canvas)
  const theme = new MutationObserver(refresh)
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  return {
    paint,
    destroy() {
      resize?.disconnect()
      theme.disconnect()
    },
  }
}
