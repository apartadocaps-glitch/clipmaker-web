import { geminiJson } from './gemini'
import { cached, hash } from './cache'
import { getGeminiKey, getGroqKey } from './settings'
import { profileContext } from './memory'

/**
 * Pide JSON a la mejor IA gratis disponible, con respaldo automático:
 * Gemini (clave del usuario) → Groq (clave opcional) → Pollinations (sin clave).
 * Las respuestas se guardan: el mismo pedido no gasta otra llamada.
 */
export async function textJson<T>(prompt: string, schema: object, opts: { cache?: boolean; lang?: string } = {}): Promise<T> {
  const full = `${profileContext(opts.lang)}${prompt}`
  const run = async () => {
    const errors: string[] = []
    if (getGeminiKey()) {
      try { return await geminiJson<T>([{ text: full }], schema) } catch (e) { errors.push((e as Error).message) }
    }
    if (getGroqKey()) {
      try { return await openaiJson<T>('https://api.groq.com/openai/v1/chat/completions', 'openai/gpt-oss-120b', full, schema, getGroqKey()) } catch (e) { errors.push(`Groq: ${(e as Error).message}`) }
    }
    try { return await openaiJson<T>('https://text.pollinations.ai/openai', 'openai', full, schema) } catch (e) { errors.push(`Pollinations: ${(e as Error).message}`) }
    throw new Error(errors[0] ?? 'Ninguna IA respondió. Revisa tus claves en Ajustes.')
  }
  return opts.cache === false ? run() : cached(`txt:${await hash(full, schema)}`, run)
}

async function openaiJson<T>(url: string, model: string, prompt: string, schema: object, key?: string): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: `Responde SOLO con JSON válido que cumpla este esquema: ${JSON.stringify(schema)}. Respeta el idioma que pide el usuario.` },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!res.ok) throw new Error(`error ${res.status}`)
  const j = await res.json()
  const txt: string = j.choices?.[0]?.message?.content ?? ''
  return JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) as T
}

/** Transcripción con marcas de tiempo por palabra (Groq Whisper, gratis con clave). */
export async function groqTranscribe(audio: Blob): Promise<{ words: { word: string; start: number; end: number }[] }> {
  const fd = new FormData()
  fd.append('file', audio, 'audio.ogg')
  fd.append('model', 'whisper-large-v3-turbo')
  fd.append('response_format', 'verbose_json')
  fd.append('timestamp_granularities[]', 'word')
  const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: `Bearer ${getGroqKey()}` }, body: fd })
  if (!res.ok) throw new Error(`Groq Whisper error ${res.status}`)
  return res.json()
}
