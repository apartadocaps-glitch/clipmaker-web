// Plantillas de subtítulos y de diseño para los clips. Todas se dibujan en canvas (gratis, en el navegador).
type Ctx = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D

export type CaptionStyle = {
  id: string
  name: string
  font: string
  size: number // relativo al ancho (1080)
  upper: boolean
  words: number // palabras visibles a la vez (1 = una palabra gigante)
  color: string
  active: string // color de la palabra que se dice
  activeBox?: string // caja detrás de la palabra activa
  box?: string // caja detrás de todo el texto
  stroke?: string
  glow?: string
  pop?: boolean // la palabra activa crece
  typewriter?: boolean // las palabras aparecen una a una
}

export const CAPTION_STYLES: CaptionStyle[] = [
  { id: 'karaoke', name: 'Karaoke amarillo', font: '900 {s}px "Arial Black", Impact, sans-serif', size: 88, upper: true, words: 4, color: '#fff', active: '#ffe14d', stroke: '#000', pop: true },
  { id: 'caja', name: 'Caja negra', font: '800 {s}px system-ui, sans-serif', size: 70, upper: false, words: 6, color: '#fff', active: '#fff', box: 'rgba(0,0,0,.78)' },
  { id: 'rosa', name: 'Resaltador rosa', font: '900 {s}px "Arial Black", sans-serif', size: 80, upper: true, words: 3, color: '#fff', active: '#fff', activeBox: '#ff3d6e', stroke: '#000' },
  { id: 'verde', name: 'Verde energía', font: '900 {s}px Impact, "Arial Black", sans-serif', size: 104, upper: true, words: 3, color: '#fff', active: '#39ff14', stroke: '#000', pop: true },
  { id: 'gigante', name: 'Una palabra gigante', font: '900 {s}px Impact, "Arial Black", sans-serif', size: 160, upper: true, words: 1, color: '#fff', active: '#fff', stroke: '#000', pop: true },
  { id: 'neon', name: 'Neón', font: '800 {s}px "Trebuchet MS", sans-serif', size: 84, upper: true, words: 3, color: '#9ff', active: '#fff', glow: '#00e5ff' },
  { id: 'minimal', name: 'Minimal elegante', font: '600 {s}px Georgia, serif', size: 58, upper: false, words: 7, color: '#fff', active: '#fff', glow: 'rgba(0,0,0,.9)' },
  { id: 'pelicula', name: 'Película', font: '500 {s}px system-ui, sans-serif', size: 52, upper: false, words: 9, color: '#fff', active: '#ffd24d', box: 'rgba(0,0,0,.55)' },
  { id: 'maquina', name: 'Máquina de escribir', font: '700 {s}px "Courier New", monospace', size: 70, upper: false, words: 6, color: '#fff', active: '#fff', box: 'rgba(0,0,0,.7)', typewriter: true },
  { id: 'comic', name: 'Cómic', font: '900 {s}px "Comic Sans MS", "Chalkboard SE", sans-serif', size: 84, upper: true, words: 3, color: '#ffe14d', active: '#ff3d6e', stroke: '#000', pop: true },
  { id: 'azul', name: 'Azul noticia', font: '800 {s}px system-ui, sans-serif', size: 68, upper: true, words: 5, color: '#fff', active: '#fff', activeBox: '#1d6bff' },
  { id: 'fuego', name: 'Fuego', font: '900 {s}px Impact, sans-serif', size: 96, upper: true, words: 3, color: '#fff', active: '#ff7a00', stroke: '#300', glow: '#ff3d00', pop: true },
]

export type Layout = { id: string; name: string; desc: string }
export const LAYOUTS: Layout[] = [
  { id: 'cara', name: 'Pantalla completa (sigue la cara)', desc: 'El video llena el vertical y la cámara sigue a quien habla.' },
  { id: 'borroso', name: 'Video completo + fondo borroso', desc: 'Se ve todo el video horizontal, con fondo difuminado.' },
  { id: 'titulo', name: 'Título arriba + video al centro', desc: 'Estilo podcast: título grande arriba y subtítulos abajo.' },
]

export const POSITIONS = [
  { v: 0.25, l: 'Arriba' },
  { v: 0.5, l: 'Centro' },
  { v: 0.68, l: 'Abajo (recomendado)' },
  { v: 0.82, l: 'Muy abajo' },
]

export type ClipLook = { caption: string; layout: string; pos: number; hook: boolean; bar: boolean }
export const DEFAULT_LOOK: ClipLook = { caption: 'karaoke', layout: 'cara', pos: 0.68, hook: true, bar: true }

/** Dibuja el subtítulo. `p` = progreso (0 a 1) dentro de la frase. */
export function drawCaption(ctx: Ctx, W: number, H: number, text: string, p: number, style: CaptionStyle, posY: number) {
  const k = W / 1080
  let words = (style.upper ? text.toUpperCase() : text).split(/\s+/).filter(Boolean)
  if (!words.length) return
  let active = Math.min(words.length - 1, Math.floor(p * words.length))
  if (style.words === 1) { words = [words[active]]; active = 0 }
  if (style.typewriter) words = words.slice(0, active + 1)
  const size = style.size * k
  const font = (s: number) => style.font.replace('{s}', String(Math.round(s)))
  ctx.font = font(size)
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const sp = ctx.measureText(' ').width
  const lines: number[][] = [[]]
  let width = 0
  words.forEach((w, i) => {
    const ww = ctx.measureText(w).width
    if (width + ww > W * 0.86 && lines[lines.length - 1].length) { lines.push([]); width = 0 }
    lines[lines.length - 1].push(i)
    width += ww + sp
  })
  const lh = size * 1.2
  const y0 = H * posY - ((lines.length - 1) * lh) / 2
  lines.forEach((ids, li) => {
    const total = ids.reduce((a, i) => a + ctx.measureText(words[i]).width, 0) + sp * (ids.length - 1)
    let x = (W - total) / 2
    const y = y0 + li * lh
    if (style.box) {
      ctx.fillStyle = style.box
      ctx.beginPath(); ctx.roundRect(x - 24 * k, y - lh / 2, total + 48 * k, lh, 14 * k); ctx.fill()
    }
    for (const i of ids) {
      const isA = i === active
      const s = style.pop && isA ? size * 1.12 : size
      ctx.font = font(s)
      const ww = ctx.measureText(words[i]).width
      if (isA && style.activeBox) {
        ctx.fillStyle = style.activeBox
        ctx.beginPath(); ctx.roundRect(x - 10 * k, y - s * 0.62, ww + 20 * k, s * 1.24, 12 * k); ctx.fill()
      }
      ctx.shadowColor = style.glow ?? 'transparent'
      ctx.shadowBlur = style.glow ? 24 * k : 0
      if (style.stroke) {
        ctx.lineWidth = s * 0.2; ctx.lineJoin = 'round'; ctx.strokeStyle = style.stroke
        ctx.strokeText(words[i], x, y)
      }
      ctx.fillStyle = isA ? style.active : style.color
      ctx.fillText(words[i], x, y)
      ctx.shadowBlur = 0
      x += ww + sp
      ctx.font = font(size)
    }
  })
}

export const styleById = (id: string) => CAPTION_STYLES.find((s) => s.id === id) ?? CAPTION_STYLES[0]
