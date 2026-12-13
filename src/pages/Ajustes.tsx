import { useState } from 'react'
import * as S from '../lib/settings'
import { getProfile, setProfile, LANGS, type PageProfile } from '../lib/memory'

const KEYS = [
  { id: 'gemini', label: 'Gemini (obligatoria)', get: S.getGeminiKey, set: S.setGeminiKey, url: 'https://aistudio.google.com/apikey', help: 'Analiza videos, escribe guiones y pone la voz.' },
  { id: 'groq', label: 'Groq (respaldo, opcional)', get: S.getGroqKey, set: S.setGroqKey, url: 'https://console.groq.com/keys', help: 'Si Gemini llega al límite, transcribe y escribe con Groq.' },
  { id: 'hf', label: 'Hugging Face (animar escenas, opcional)', get: S.getHfToken, set: S.setHfToken, url: 'https://huggingface.co/settings/tokens', help: 'Convierte imágenes en video real. Crea un token tipo "Read".' },
  { id: 'poll', label: 'Pollinations (imágenes más rápidas, opcional)', get: S.getPollinationsKey, set: S.setPollinationsKey, url: 'https://enter.pollinations.ai', help: 'Sin clave también funciona, solo que más lento.' },
]

export default function Ajustes() {
  const [vals, setVals] = useState<Record<string, string>>(Object.fromEntries(KEYS.map((k) => [k.id, k.get()])))
  const [perfil, setPerfil] = useState<PageProfile>(getProfile())
  const [saved, setSaved] = useState(false)
  const save = () => { KEYS.forEach((k) => k.set(vals[k.id] ?? '')); setProfile(perfil); setSaved(true) }
  const field = (k: keyof PageProfile, label: string, ph: string) => (
    <label>{label}<input value={perfil[k]} placeholder={ph} onChange={(e) => { setPerfil({ ...perfil, [k]: e.target.value }); setSaved(false) }} /></label>
  )
  return (
    <div className="card narrow">
      <h2>🧠 Memoria de tu página</h2>
      <p className="muted">La IA usa esto en todo lo que crea, así no tienes que repetirlo.</p>
      {field('nombre', 'Nombre de tu página', 'Ej: Historias que enseñan')}
      {field('tema', 'De qué trata', 'Ej: novelas de animales, motivación, chismes')}
      {field('publico', 'Para quién', 'Ej: mamás de 25 a 45 años')}
      {field('tono', 'Tono', 'Ej: emotivo, gracioso, dramático')}
      {field('pais', 'País de tu público', 'Colombia')}
      <label>Idioma de tu contenido<select value={perfil.idioma} onChange={(e) => { setPerfil({ ...perfil, idioma: e.target.value }); setSaved(false) }}>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></label>
      <h2>🔑 Tus claves gratis</h2>
      <p className="muted">Se guardan solo en este navegador. Mientras más pongas, menos se detiene la app por límites.</p>
      {KEYS.map((k) => (
        <label key={k.id}>{k.label} · <a href={k.url} target="_blank" rel="noreferrer">sacar clave</a>
          <input type="password" value={vals[k.id]} onChange={(e) => { setVals({ ...vals, [k.id]: e.target.value }); setSaved(false) }} />
          <small>{k.help}</small>
        </label>
      ))}
      <button className="btn" onClick={save}>Guardar</button>
      {saved && <p className="notice">Guardado ✅</p>}
    </div>
  )
}
