import { useState } from 'react'
import { getGeminiKey, getPollinationsKey, setGeminiKey, setPollinationsKey } from '../lib/settings'

export default function Ajustes() {
  const [key, setKey] = useState(getGeminiKey())
  const [pk, setPk] = useState(getPollinationsKey())
  const [saved, setSaved] = useState(false)
  return (
    <div className="card narrow">
      <h2>Tu clave de IA (gratis)</h2>
      <ol>
        <li>Entra a <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">aistudio.google.com/apikey</a> con tu cuenta de Google.</li>
        <li>Dale a <b>Create API key</b> y cópiala.</li>
        <li>Pégala aquí y guarda.</li>
      </ol>
      <p className="muted">Tus claves se guardan solo en este navegador. Nadie más las ve.</p>
      <input type="password" placeholder="Clave de Gemini (obligatoria)" value={key} onChange={(e) => { setKey(e.target.value); setSaved(false) }} />
      <details><summary className="muted">Opcional: imágenes más rápidas</summary>
        <p className="muted">Sin clave, las imágenes gratis tardan ~45 s cada una. Si tienes una clave de <a href="https://enter.pollinations.ai" target="_blank" rel="noreferrer">Pollinations</a>, pégala aquí.</p>
        <input type="password" placeholder="Clave de Pollinations (opcional)" value={pk} onChange={(e) => { setPk(e.target.value); setSaved(false) }} />
      </details>
      <button className="btn" onClick={() => { setGeminiKey(key); setPollinationsKey(pk); setSaved(true) }}>Guardar</button>
      {saved && <p className="notice">Guardada ✅</p>}
    </div>
  )
}
