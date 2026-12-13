import { ALL_FORMATS, BlobSource, BufferTarget, CanvasSink, Conversion, Input, Mp4OutputFormat, OggOutputFormat, Output, type VideoSample } from 'mediabunny'
import { blobToBase64, geminiJson } from './gemini'
import { groqTranscribe, textJson } from './ai'
import { cached, fileId, hash } from './cache'
import { profileContext } from './memory'
import { getGeminiKey, getGroqKey } from './settings'
import { drawCaption, styleById, type ClipLook } from './captionStyles'

export type Caption = { start: number; end: number; text: string }
export type Clip = { title: string; hook: string; reason: string; score: number; start: number; end: number; captions: Caption[]; description: string; hashtags: string[] }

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
          description: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          captions: {
            type: 'array',
            items: {
              type: 'object',
              properties: { start: { type: 'number' }, end: { type: 'number' }, text: { type: 'string' } },
              required: ['start', 'end', 'text'],
            },
          },
        },
        required: ['title', 'hook', 'reason', 'score', 'start', 'end', 'description', 'hashtags', 'captions'],
      },
    },
  },
  required: ['clips'],
}

type Opts = { count: number; minSec: number; maxSec: number; topic: string; lang: string }

function rules(o: Opts) {
  return `Eres el mejor editor de Reels/Shorts virales de Latinoamérica. Elige los ${o.count} mejores momentos para clips verticales de Facebook y YouTube.
${o.topic ? `Tema o público: ${o.topic}.` : ''}
Qué hace que un clip funcione (aplícalo):
- Los primeros 2 segundos enganchan: pregunta, frase polémica, dato sorprendente, emoción fuerte o promesa.
- Una sola idea completa con inicio, tensión y remate; nunca cortar a mitad de frase.
- Prefiere historias personales, opiniones fuertes, humor, consejos accionables y momentos emotivos.
- Duración entre ${o.minSec} y ${o.maxSec} segundos.
Para cada clip: title (máx. 60 caracteres, llamativo), hook (3 a 6 palabras para mostrar en pantalla), reason (por qué funcionará), score (1 a 100), start y end (segundos del audio completo), description (texto para publicar, 2 frases con llamado a comentar), hashtags (5 a 8, sin #).
title, hook, reason, description y hashtags SIEMPRE en ${o.lang}. Los subtítulos (captions) van en el idioma en que se habla en el video.
Ordena de mayor a menor score.`
}

/** Encuentra los mejores momentos. Usa la memoria: el mismo video y opciones no se analizan dos veces. */
export async function findClips(file: File, audio: () => Promise<Blob>, o: Opts, onStatus: (s: string) => void): Promise<Clip[]> {
  const key = `clips:${await hash(fileId(file), o, profileContext(o.lang))}`
  return cached(key, async () => {
    let clips: Clip[] | null = null
    let err = ''
    const a = await audio()
    if (getGeminiKey()) {
      onStatus('Gemini está escuchando el video y eligiendo los mejores momentos…')
      try {
        const prompt = `${profileContext(o.lang)}${rules(o)}
- captions: subtítulos fieles a lo dicho, trozos de 2 a 5 palabras, start y end en segundos del audio completo. No inventes palabras.`
        clips = (await geminiJson<{ clips: Clip[] }>([{ text: prompt }, { inlineData: { mimeType: 'audio/ogg', data: await blobToBase64(a) } }], SCHEMA)).clips
      } catch (e) { err = (e as Error).message }
    }
    if (!clips && getGroqKey()) {
      onStatus('Transcribiendo con Whisper (Groq)…')
      const { words } = await cached(`tr:${await hash(fileId(file))}`, () => groqTranscribe(a))
      const lines: string[] = []
      for (let i = 0; i < words.length; i += 12) lines.push(`[${words[i].start.toFixed(1)}] ${words.slice(i, i + 12).map((w) => w.word).join(' ')}`)
      onStatus('La IA está eligiendo los mejores momentos…')
      const noCaps = { ...SCHEMA, properties: { clips: { type: 'array', items: { ...SCHEMA.properties.clips.items, required: SCHEMA.properties.clips.items.required.filter((r) => r !== 'captions') } } } }
      const r = await textJson<{ clips: Clip[] }>(`${rules(o)}
Transcripción con segundos:
${lines.join('\n')}`, noCaps, { lang: o.lang })
      clips = r.clips.map((c) => ({ ...c, captions: wordsToCaptions(words.filter((w) => w.start >= c.start && w.end <= c.end + 0.3)) }))
    }
    if (!clips) throw new Error(err || 'Pon tu clave gratis de Gemini (o de Groq) en Ajustes para analizar videos.')
    return clips.filter((c) => c.end > c.start).sort((a, b) => b.score - a.score)
  })
}

function wordsToCaptions(words: { word: string; start: number; end: number }[]): Caption[] {
  const out: Caption[] = []
  for (let i = 0; i < words.length; i += 4) {
    const g = words.slice(i, i + 4)
    out.push({ start: g[0].start, end: g[g.length - 1].end, text: g.map((w) => w.word.trim()).join(' ') })
  }
  return out
}

/** Sigue la cara de quien habla para encuadrar el vertical (MediaPipe, gratis en el navegador). */
async function faceTrack(file: File, start: number, end: number): Promise<{ t: number; x: number }[]> {
  return cached(`face:${await hash(fileId(file), start, end)}`, async () => {
    try {
      const { FaceDetector, FilesetResolver } = await import('@mediapipe/tasks-vision')
      const fs = await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.4.0/wasm')
      const det = await FaceDetector.createFromOptions(fs, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite' },
        runningMode: 'IMAGE',
      })
      const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
      const track = await input.getPrimaryVideoTrack()
      if (!track) return []
      const sink = new CanvasSink(track, { width: 480 })
      const times: number[] = []
      for (let t = start; t < end; t += 0.5) times.push(t)
      const pts: { t: number; x: number }[] = []
      let i = 0
      for await (const wc of sink.canvasesAtTimestamps(times)) {
        const t = times[i++]
        if (!wc) continue
        const faces = det.detect(wc.canvas as HTMLCanvasElement).detections
        if (!faces.length) continue
        // La cara más grande suele ser quien habla.
        const b = faces.map((f) => f.boundingBox!).sort((p, q) => q.width * q.height - p.width * p.height)[0]
        pts.push({ t, x: (b.originX + b.width / 2) / wc.canvas.width })
      }
      det.close()
      // Suavizado para que la cámara no salte.
      return pts.map((p, k) => {
        const win = pts.slice(Math.max(0, k - 2), k + 3)
        return { t: p.t, x: win.reduce((a, w) => a + w.x, 0) / win.length }
      })
    } catch {
      return []
    }
  })
}

function faceXAt(track: { t: number; x: number }[], t: number) {
  if (!track.length) return 0.5
  if (t <= track[0].t) return track[0].x
  for (let i = 1; i < track.length; i++) {
    if (t <= track[i].t) {
      const a = track[i - 1], b = track[i]
      return a.x + ((b.x - a.x) * (t - a.t)) / (b.t - a.t)
    }
  }
  return track[track.length - 1].x
}

const W = 1080
const H = 1920

/** Corta el clip, lo pone vertical 9:16 con subtítulos y devuelve un MP4. */
export async function renderClip(file: File, clip: Clip, look: ClipLook, onProgress: (p: number) => void): Promise<Blob> {
  const input = new Input({ source: new BlobSource(file), formats: ALL_FORMATS })
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const canvas = new OffscreenCanvas(W, H)
  const ctx = canvas.getContext('2d')!
  onProgress(0)
  const track = look.layout === 'cara' ? await faceTrack(file, clip.start, clip.end) : []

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
        drawFrame(ctx, sample, clip, t, faceXAt(track, t), look)
        return canvas
      },
    },
  })
  if (!conv.isValid) throw new Error('Tu navegador no pudo procesar este video. Usa Chrome o Edge actualizados.')
  conv.onProgress = onProgress
  await conv.execute()
  return new Blob([output.target.buffer!], { type: 'video/mp4' })
}

function drawFrame(ctx: OffscreenCanvasRenderingContext2D, sample: VideoSample, clip: Clip, t: number, fx: number, look: ClipLook) {
  const sw = sample.displayWidth
  const sh = sample.displayHeight
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, W, H)
  if (look.layout === 'cara' || sw / sh <= W / H) {
    // Pantalla completa: recorte vertical centrado en la cara de quien habla.
    if (sw / sh > W / H) {
      const cropW = sh * (W / H)
      const left = Math.min(sw - cropW, Math.max(0, fx * sw - cropW / 2))
      sample.draw(ctx, left, 0, cropW, sh, 0, 0, W, H)
    } else sample.drawWithFit(ctx, { fit: 'cover' })
  } else {
    // Fondo borroso con el mismo video + video completo encima.
    ctx.filter = 'blur(40px) brightness(.55)'
    const cropW = sh * (W / H)
    sample.draw(ctx, (sw - cropW) / 2, 0, cropW, sh, -60, -60, W + 120, H + 120)
    ctx.filter = 'none'
    const vh = (W * sh) / sw
    sample.draw(ctx, 0, (H - vh) / 2 + (look.layout === 'titulo' ? -H * 0.04 : 0), W, vh)
    if (look.layout === 'titulo') drawText(ctx, clip.title.toUpperCase(), H * 0.17, 72, '#ffffff', null)
  }
  if (look.hook && t - clip.start < 3 && clip.hook && look.layout !== 'titulo') {
    drawText(ctx, clip.hook.toUpperCase(), H * 0.12, 78, '#ffffff', '#ff3d6e')
  }
  const cap = clip.captions.find((c) => t >= c.start && t < c.end)
  if (cap) {
    const style = styleById(look.caption)
    // Partir la frase en grupos del tamaño que pide la plantilla.
    const all = cap.text.split(/\s+/).filter(Boolean)
    const per = Math.max(1, Math.min(all.length, style.words === 1 ? all.length : style.words))
    const p = (t - cap.start) / Math.max(0.01, cap.end - cap.start)
    const g = Math.min(Math.ceil(all.length / per) - 1, Math.floor(p * Math.ceil(all.length / per)))
    const groupP = p * Math.ceil(all.length / per) - g
    drawCaption(ctx, W, H, all.slice(g * per, g * per + per).join(' '), style.words === 1 ? p : groupP, style, look.layout === 'titulo' ? 0.8 : look.pos)
  }
  if (look.bar) {
    const p = Math.min(1, Math.max(0, (t - clip.start) / (clip.end - clip.start)))
    ctx.fillStyle = 'rgba(255,255,255,.25)'
    ctx.fillRect(0, H - 14, W, 14)
    ctx.fillStyle = '#ff3d6e'
    ctx.fillRect(0, H - 14, W * p, 14)
  }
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
