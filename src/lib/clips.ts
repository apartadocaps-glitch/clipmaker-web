import { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, OggOutputFormat, Output, type VideoSample } from 'mediabunny'
import { blobToBase64, geminiJson } from './gemini'

export type Caption = { start: number; end: number; text: string }
export type Clip = { title: string; hook: string; reason: string; score: number; start: number; end: number; captions: Caption[] }

/** Máximo de minutos que aceptamos (por el límite de 20 MB de Gemini en una sola petición). */
export const MAX_MINUTES = 90

export async function videoDuration(file: File) {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  return input.computeDuration()
}

/** Saca solo el audio, en mono y muy liviano, para mandarlo a la IA. */
export async function extractAudio(file: File, onProgress: (p: number) => void): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  const output = new Output({ format: new OggOutputFormat(), target: new BufferTarget() })
  const conv = await Conversion.init({
    input,
    output,
    video: { discard: true },
    audio: { codec: 'opus', numberOfChannels: 1, bitrate: 16_000 },
  })
  if (!conv.isValid) throw new Error('No pude leer el audio de este video. Prueba con un MP4.')
  conv.onProgress = onProgress
  await conv.execute()
  return new Blob([output.target.buffer!], { type: 'audio/ogg' })
}

const SCHEMA = {
  type: 'object',
  properties: {
    clips: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          hook: { type: 'string' },
          reason: { type: 'string' },
          score: { type: 'number' },
          start: { type: 'number' },
          end: { type: 'number' },
          captions: {
            type: 'array',
            items: {
              type: 'object',
              properties: { start: { type: 'number' }, end: { type: 'number' }, text: { type: 'string' } },
              required: ['start', 'end', 'text'],
            },
          },
        },
        required: ['title', 'hook', 'reason', 'score', 'start', 'end', 'captions'],
      },
    },
  },
  required: ['clips'],
}

/** La IA escucha el audio y elige los mejores momentos, con subtítulos. */
export async function findClips(audio: Blob, opts: { count: number; minSec: number; maxSec: number; topic: string }): Promise<Clip[]> {
  const prompt = `Eres editor experto en videos virales para Facebook Reels y YouTube Shorts en Latinoamérica.
Escucha este audio y elige los ${opts.count} mejores momentos para clips verticales.
Cada clip debe durar entre ${opts.minSec} y ${opts.maxSec} segundos, entenderse solo, empezar con una frase que enganche y terminar en una idea completa (no cortar frases).
${opts.topic ? `Tema o público del canal: ${opts.topic}.` : ''}
Para cada clip da:
- title: título corto y llamativo en el idioma del audio (máx. 60 caracteres).
- hook: frase gancho de 3 a 6 palabras para mostrar al inicio.
- reason: por qué puede volverse viral (una frase).
- score: de 1 a 100 qué tan viral puede ser.
- start y end: segundos exactos desde el inicio del audio.
- captions: subtítulos fieles a lo que se dice dentro del clip, en trozos de 2 a 6 palabras, con start y end en segundos desde el inicio del audio (no del clip).
Ordena de mayor a menor score. No inventes palabras que no se dicen.`
  const data = await geminiJson<{ clips: Clip[] }>(
    [{ text: prompt }, { inlineData: { mimeType: 'audio/ogg', data: await blobToBase64(audio) } }],
    SCHEMA,
  )
  return data.clips
    .filter((c) => c.end > c.start)
    .sort((a, b) => b.score - a.score)
}

const W = 1080
const H = 1920

/** Corta el clip, lo pone vertical 9:16 con subtítulos y devuelve un MP4. */
export async function renderClip(file: File, clip: Clip, onProgress: (p: number) => void): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const canvas = new OffscreenCanvas(W, H)
  const ctx = canvas.getContext('2d')!

  const conv = await Conversion.init({
    input,
    output,
    trim: { start: clip.start, end: clip.end },
    video: {
      forceTranscode: true,
      processedWidth: W,
      processedHeight: H,
      process: (sample: VideoSample) => {
        // El tiempo puede venir relativo al inicio del clip o al video completo.
        let t = sample.timestamp
        if (t < clip.start - 1) t += clip.start
        drawFrame(ctx, sample, clip, t)
        return canvas
      },
    },
  })
  if (!conv.isValid) throw new Error('Tu navegador no pudo procesar este video. Usa Chrome o Edge actualizados.')
  conv.onProgress = onProgress
  await conv.execute()
  return new Blob([output.target.buffer!], { type: 'video/mp4' })
}

function drawFrame(ctx: OffscreenCanvasRenderingContext2D, sample: VideoSample, clip: Clip, t: number) {
  const sw = sample.displayWidth
  const sh = sample.displayHeight
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  if (sw / sh > W / H) {
    // Video horizontal: fondo borroso + recorte central que llena la pantalla.
    const cropW = sh * (W / H)
    sample.draw(ctx, (sw - cropW) / 2, 0, cropW, sh, 0, 0, W, H)
  } else {
    sample.drawWithFit(ctx, { fit: 'cover' })
  }

  // Gancho arriba los primeros 3 segundos.
  if (t - clip.start < 3 && clip.hook) {
    drawText(ctx, clip.hook.toUpperCase(), H * 0.12, 78, '#ffffff', '#ff3d6e')
  }
  const cap = clip.captions.find((c) => t >= c.start && t < c.end)
  if (cap) drawText(ctx, cap.text.toUpperCase(), H * 0.7, 84, '#ffe14d', null)
}

function drawText(ctx: OffscreenCanvasRenderingContext2D, text: string, y: number, size: number, color: string, box: string | null) {
  ctx.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const lines = wrap(ctx, text, W * 0.86)
  const lh = size * 1.15
  lines.forEach((line, i) => {
    const ly = y + (i - (lines.length - 1) / 2) * lh
    if (box) {
      const w = ctx.measureText(line).width + 50
      ctx.fillStyle = box
      ctx.beginPath()
      ctx.roundRect(W / 2 - w / 2, ly - lh / 2, w, lh, 18)
      ctx.fill()
    } else {
      ctx.lineWidth = size * 0.18
      ctx.strokeStyle = '#000'
      ctx.lineJoin = 'round'
      ctx.strokeText(line, W / 2, ly)
    }
    ctx.fillStyle = color
    ctx.fillText(line, W / 2, ly)
  })
}

function wrap(ctx: OffscreenCanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(/\s+/)
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w
    if (ctx.measureText(next).width > max && cur) {
      lines.push(cur)
      cur = w
    } else cur = next
  }
  if (cur) lines.push(cur)
  return lines.slice(0, 3)
}

export const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
