import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output } from 'mediabunny'
import { GEMINI_MODEL } from './gemini'
import { textJson } from './ai'
import { cached, hash } from './cache'
import { getGeminiKey, getPollinationsKey } from './settings'
import type { Template } from './templates'

export type Scene = { narration: string; image_prompt: string }
export type Story = { title: string; description: string; hashtags: string[]; scenes: Scene[] }

const SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    hashtags: { type: 'array', items: { type: 'string' } },
    scenes: {
      type: 'array',
      items: { type: 'object', properties: { narration: { type: 'string' }, image_prompt: { type: 'string' } }, required: ['narration', 'image_prompt'] },
    },
  },
  required: ['title', 'description', 'hashtags', 'scenes'],
}

/** ~2.5 palabras por segundo de voz. */
export async function writeStory(t: Template, idea: string, seconds: number, chapter: { n: number; previous: string } | null, lang: string): Promise<Story> {
  const scenes = Math.max(4, Math.round(seconds / (seconds > 90 ? 14 : 7)))
  const words = Math.round(seconds * 2.5)
  const prompt = `Escribe el guion de un video ${seconds > 90 ? 'largo' : 'corto vertical'} para Facebook y YouTube.
Tipo: ${t.name} (${t.guide}).
Idea del usuario: ${idea || 'inventa una idea original y muy enganchadora'}.
IDIOMA: escribe title, description, hashtags y TODA la narración en ${lang}. Solo image_prompt va en inglés.
${chapter ? `Es el CAPÍTULO ${chapter.n} de una novela. Resumen de lo anterior: ${chapter.previous}. Continúa la historia y termina con suspenso para el siguiente capítulo.` : ''}
Reglas:
- Exactamente ${scenes} escenas y unas ${words} palabras de narración en total.
- La primera frase debe enganchar en 3 segundos. Termina con una pregunta o llamado a seguir la página.
- Contenido 100% original, apto para monetizar: sin marcas, sin personajes con derechos de autor, sin violencia gráfica.
- Mantén los mismos personajes y su aspecto en todas las escenas.
- image_prompt: en INGLÉS, describe la imagen de la escena (personajes con su aspecto fijo, acción, lugar), sin texto en la imagen, y añade el estilo: ${t.style}.
- title: título viral; description: 2 frases para la publicación; hashtags: 5 a 8 sin el símbolo #.`
  return textJson<Story>(prompt, SCHEMA, { cache: false, lang })
}

/** Imagen gratis con Pollinations (sin clave: lenta, 1 cada ~45 s). */
export async function makeImage(prompt: string, seed: number, w: number, h: number): Promise<{ bmp: ImageBitmap; blob: Blob | null }> {
  const blob = await cached<Blob | null>(`img:${await hash(prompt, seed, w, h)}`, () => fetchImage(prompt, seed, w, h))
  return { bmp: blob ? await createImageBitmap(blob) : await fallbackImage(w, h, seed), blob }
}

async function fetchImage(prompt: string, seed: number, w: number, h: number): Promise<Blob | null> {
  const key = getPollinationsKey()
  const q = `${encodeURIComponent(prompt)}?width=${w}&height=${h}&seed=${seed}&nologo=true&model=flux`
  // Con clave: API nueva. Sin clave: servidor público gratis.
  const url = key ? `https://gen.pollinations.ai/image/${q}` : `https://image.pollinations.ai/prompt/${q}`
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch(url, key ? { headers: { Authorization: `Bearer ${key}` } } : undefined)
      if (res.ok && res.headers.get('content-type')?.startsWith('image')) return await res.blob()
    } catch { /* reintenta */ }
    await new Promise((r) => setTimeout(r, 8_000 * (attempt + 1)))
  }
  return null
}

async function fallbackImage(w: number, h: number, seed: number) {
  const c = new OffscreenCanvas(w, h)
  const x = c.getContext('2d')!
  const g = x.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, `hsl(${(seed * 47) % 360} 70% 45%)`)
  g.addColorStop(1, `hsl(${(seed * 47 + 90) % 360} 70% 20%)`)
  x.fillStyle = g
  x.fillRect(0, 0, w, h)
  return createImageBitmap(c)
}

/** Voz con Gemini TTS (clave del usuario). Devuelve null si no se pudo. */
export async function makeVoice(text: string, voice: string): Promise<AudioBuffer | null> {
  const key = getGeminiKey()
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}-tts:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ parts: [{ text: `Narra con emoción, como en un video viral de historias:\n${text}` }] }],
      generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } } },
    }),
  }).catch(() => null)
  if (!res?.ok) return null
  const data = await res.json()
  const part = data?.candidates?.[0]?.content?.parts?.find((p: { inlineData?: unknown }) => p.inlineData)?.inlineData
  if (!part?.data) return null
  const bytes = Uint8Array.from(atob(part.data), (c) => c.charCodeAt(0))
  const rate = Number(/rate=(\d+)/.exec(part.mimeType ?? '')?.[1] ?? 24000)
  const ctx = new OfflineAudioContext(1, 1, 48000)
  if (/wav/.test(part.mimeType)) return ctx.decodeAudioData(bytes.buffer)
  // PCM 16 bits sin cabecera.
  const pcm = new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2))
  const buf = new AudioBuffer({ length: pcm.length, sampleRate: rate, numberOfChannels: 1 })
  const ch = buf.getChannelData(0)
  for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 32768
  return buf
}

/** Arma el video: imágenes con movimiento + voz + subtítulos. */
export async function renderStory(
  story: Story,
  images: ImageBitmap[],
  anims: (ImageBitmap[] | null)[],
  voice: AudioBuffer | null,
  vertical: boolean,
  onProgress: (p: number) => void,
): Promise<Blob> {
  const W = vertical ? 1080 : 1920
  const H = vertical ? 1920 : 1080
  const FPS = 30
  const chars = story.scenes.map((s) => Math.max(10, s.narration.length))
  const totalChars = chars.reduce((a, b) => a + b, 0)
  const total = voice ? voice.duration + 0.8 : totalChars / 15
  const durs = chars.map((c) => (c / totalChars) * total)

  const canvas = new OffscreenCanvas(W, H)
  const ctx = canvas.getContext('2d')!
  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() })
  const video = new CanvasSource(canvas, { codec: 'avc', bitrate: 6_000_000 })
  output.addVideoTrack(video, { frameRate: FPS })
  let audio: AudioBufferSource | null = null
  if (voice) {
    audio = new AudioBufferSource({ codec: 'aac', bitrate: 128_000 })
    output.addAudioTrack(audio)
  }
  await output.start()
  if (audio && voice) await audio.add(voice)

  const frames = Math.ceil(total * FPS)
  let sceneStart = 0
  let si = 0
  for (let f = 0; f < frames; f++) {
    const t = f / FPS
    while (si < durs.length - 1 && t >= sceneStart + durs[si]) sceneStart += durs[si++]
    const local = (t - sceneStart) / durs[si]
    // Escena animada con IA (va y vuelve para llenar el tiempo) o imagen con efecto Ken Burns.
    const anim = anims[si]
    let img = images[si]
    if (anim) {
      const k = Math.floor((t - sceneStart) * 16) % (anim.length * 2 - 1)
      img = anim[k < anim.length ? k : anim.length * 2 - 2 - k]
    }
    const zoom = anim ? 1 : 1.05 + 0.12 * (si % 2 ? 1 - local : local)
    const scale = Math.max(W / img.width, H / img.height) * zoom
    const dw = img.width * scale
    const dh = img.height * scale
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    ctx.drawImage(img, (W - dw) / 2 + (si % 3 - 1) * 20 * local, (H - dh) / 2, dw, dh)
    // Transición suave a la siguiente escena (último 0,5 s).
    const left = sceneStart + durs[si] - t
    if (si < images.length - 1 && left < 0.5) {
      const nx = images[si + 1]
      const ns = Math.max(W / nx.width, H / nx.height) * 1.05
      ctx.globalAlpha = 1 - left / 0.5
      ctx.drawImage(nx, (W - nx.width * ns) / 2, (H - nx.height * ns) / 2, nx.width * ns, nx.height * ns)
      ctx.globalAlpha = 1
    }
    // Subtítulo: trozos de 4 palabras repartidos en la escena.
    const words = story.scenes[si].narration.split(/\s+/)
    const chunks: string[] = []
    for (let i = 0; i < words.length; i += 4) chunks.push(words.slice(i, i + 4).join(' '))
    const chunk = chunks[Math.min(chunks.length - 1, Math.floor(local * chunks.length))]
    caption(ctx, chunk.toUpperCase(), W, vertical ? H * 0.72 : H * 0.85, vertical ? 76 : 64)
    if (f === 0) caption(ctx, story.title.toUpperCase(), W, H * 0.14, vertical ? 70 : 56)
    await video.add(t, 1 / FPS)
    if (f % 15 === 0) onProgress(f / frames)
  }
  video.close()
  audio?.close()
  await output.finalize()
  return new Blob([output.target.buffer!], { type: 'video/mp4' })
}

function caption(ctx: OffscreenCanvasRenderingContext2D, text: string, W: number, y: number, size: number) {
  ctx.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const words = text.split(' ')
  const lines: string[] = []
  let cur = ''
  for (const w of words) {
    const n = cur ? `${cur} ${w}` : w
    if (ctx.measureText(n).width > W * 0.86 && cur) { lines.push(cur); cur = w } else cur = n
  }
  if (cur) lines.push(cur)
  lines.forEach((l, i) => {
    const ly = y + (i - (lines.length - 1) / 2) * size * 1.15
    ctx.lineWidth = size * 0.18
    ctx.strokeStyle = '#000'
    ctx.lineJoin = 'round'
    ctx.strokeText(l, W / 2, ly)
    ctx.fillStyle = '#fff'
    ctx.fillText(l, W / 2, ly)
  })
}
