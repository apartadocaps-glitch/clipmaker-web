// Memoria de la página del usuario: la IA la usa en cada pedido para no preguntar lo mismo.
export type PageProfile = { nombre: string; tema: string; publico: string; tono: string; pais: string }
const P = 'clipmaker.perfil'
const H = 'clipmaker.historial'

export const getProfile = (): PageProfile =>
  ({ nombre: '', tema: '', publico: '', tono: '', pais: 'Colombia', ...JSON.parse(localStorage.getItem(P) ?? '{}') })
export const setProfile = (p: PageProfile) => localStorage.setItem(P, JSON.stringify(p))

/** Títulos ya creados, para no repetir ideas. */
export const getHistory = (): string[] => JSON.parse(localStorage.getItem(H) ?? '[]')
export function remember(title: string) {
  localStorage.setItem(H, JSON.stringify([title, ...getHistory().filter((t) => t !== title)].slice(0, 60)))
}

export function profileContext() {
  const p = getProfile()
  const parts = [
    p.nombre && `Página: ${p.nombre}`,
    p.tema && `Tema: ${p.tema}`,
    p.publico && `Público: ${p.publico}`,
    p.tono && `Tono: ${p.tono}`,
    p.pais && `País del público: ${p.pais}`,
  ].filter(Boolean)
  const h = getHistory().slice(0, 15)
  return (parts.length ? `Datos de la página del usuario: ${parts.join('. ')}.\n` : '') +
    (h.length ? `Ya publicó estos títulos, NO repitas ideas: ${h.join(' | ')}.\n` : '')
}
