import { getGeminiKey } from './settings'

export const GEMINI_MODEL = 'gemini-3.8-flash'

type Part = { text: string } | { inlineData: { mimeType: string; data: string } }

/** Llama a Gemini con la clave del usuario y devuelve el JSON que pide `schema`. */
export async function geminiJson<T>(parts: Part[], schema: object, model = GEMINI_MODEL): Promise<T> {
  const key = getGeminiKey()
  if (!key) throw new Error('Primero pon tu clave gratis de Gemini en Ajustes.')
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema, temperature: 0.4 },
    }),
  })
  if (!res.ok) {
    const body = await res.text()
    if (res.status === 429) throw new Error('Llegaste al límite gratis de Gemini por ahora. Espera un minuto e inténtalo otra vez.')
    if (res.status === 400 && /API key/i.test(body)) throw new Error('Tu clave de Gemini no es válida. Revísala en Ajustes.')
    throw new Error(`Gemini respondió con error ${res.status}.`)
  }
  const data = await res.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('')
  if (!text) throw new Error('La IA no devolvió respuesta. Inténtalo de nuevo.')
  return JSON.parse(text) as T
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '')
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}
