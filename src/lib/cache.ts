import { createStore, get, set } from 'idb-keyval'

// Memoria local (IndexedDB): lo que la IA ya hizo no se vuelve a pedir.
const store = createStore('clipmaker', 'cache')

export async function hash(...parts: unknown[]) {
  const data = new TextEncoder().encode(JSON.stringify(parts))
  const buf = await crypto.subtle.digest('SHA-256', data)
  return [...new Uint8Array(buf)].slice(0, 16).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function cached<T>(key: string, make: () => Promise<T>): Promise<T> {
  const hit = await get<T>(key, store).catch(() => undefined)
  if (hit !== undefined) return hit
  const val = await make()
  await set(key, val, store).catch(() => {})
  return val
}

export const fileId = (f: File) => `${f.name}|${f.size}|${f.lastModified}`
