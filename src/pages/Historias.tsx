import { useState } from 'react'
import { TEMPLATES } from '../lib/templates'
import { makeImage, makeVoice, renderStory, writeStory, type Story } from '../lib/story'
import { download } from '../lib/download'
import { remember } from '../lib/memory'
import { animateImage } from '../lib/hf'
import { getHfToken } from '../lib/settings'

const DURS = [
  { v: 45, l: 'Corto 45 s (Reels/Shorts)' },
  { v: 90, l: 'Medio 1:30' },
  { v: 180, l: 'Largo 3 min' },
  { v: 300, l: 'Largo 5 min' },
]

export default function Historias() {
  const [tid, setTid] = useState(TEMPLATES[0].id)
  const [idea, setIdea] = useState('')
  const [secs, setSecs] = useState(45)
  const [lang, setLang] = useState('español latino (Colombia)')
  const [novela, setNovela] = useState(false)
  const [story, setStory] = useState<Story | null>(null)
  const [chapter, setChapter] = useState(1)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [animar, setAnimar] = useState(2)
  const t = TEMPLATES.find((x) => x.id === tid)!
  const vertical = secs <= 90

  async function crear(next = false) {
    setBusy(true); setError('')
    try {
      const n = next ? chapter + 1 : 1
      setStatus('La IA está escribiendo el guion…')
      const prev = next && story ? `${story.title}: ${story.scenes.map((s) => s.narration).join(' ').slice(-1200)}` : ''
      const s = await writeStory(t, idea, secs, novela ? { n, previous: prev || 'es el primer capítulo' } : null, lang)
      setStory(s); setChapter(n)
      setStatus('Grabando la voz…')
      const voice = await makeVoice(s.scenes.map((x) => x.narration).join(' '), t.voice)
      const seed = Math.floor(Math.random() * 1e6)
      const imgs: ImageBitmap[] = []
      const blobs: (Blob | null)[] = []
      for (let i = 0; i < s.scenes.length; i++) {
        setStatus(`Dibujando imagen ${i + 1} de ${s.scenes.length} (las imágenes gratis pueden tardar hasta 1 minuto cada una)…`)
        const r = await makeImage(s.scenes[i].image_prompt, seed + i, vertical ? 768 : 1344, vertical ? 1344 : 768)
        imgs.push(r.bmp); blobs.push(r.blob)
      }
      // Animar con IA las escenas clave: el inicio (gancho) y el final (giro).
      const anims: (ImageBitmap[] | null)[] = s.scenes.map(() => null)
      if (getHfToken() && animar > 0) {
        const keys = [0, s.scenes.length - 1, 1, s.scenes.length - 2].filter((v, i, a) => v >= 0 && a.indexOf(v) === i).slice(0, animar)
        for (const [n, i] of keys.entries()) {
          if (!blobs[i]) continue
          setStatus(`Animando la escena ${i + 1} con IA (${n + 1} de ${keys.length}, ~1 minuto)…`)
          anims[i] = await animateImage(blobs[i]!, s.scenes[i].image_prompt)
          if (!anims[i]) break // se acabó la cuota gratis de hoy
        }
      }
      const blob = await renderStory(s, imgs, anims, voice, vertical, (p) => setStatus(`Armando el video… ${Math.round(p * 100)}%`))
      remember(s.title)
      download(blob, novela ? `${s.title} - Capítulo ${n}` : s.title)
      setStatus(voice ? '¡Listo! Tu video se descargó.' : '¡Listo! Se descargó, pero sin voz: el límite gratis de voz se acabó por hoy. Puedes ponerle tu propia voz al subirlo.')
    } catch (e) {
      setError((e as Error).message); setStatus('')
    } finally { setBusy(false) }
  }

  return (
    <>
      <h1>🎬 Historias con IA</h1>
      <p className="muted">Elige una plantilla, escribe una idea (o déjala vacía) y la IA arma guion, imágenes, voz y subtítulos.</p>
      <div className="grid5">
        {TEMPLATES.map((x) => (
          <button key={x.id} className={`tile ${x.id === tid ? 'sel' : ''}`} onClick={() => setTid(x.id)}>
            <span className="emoji">{x.emoji}</span><b>{x.name}</b><small>{x.desc}</small>
          </button>
        ))}
      </div>
      <div className="card form" style={{ marginTop: 16 }}>
        <label>Tu idea (opcional)<input value={idea} placeholder="Ej: una gata que descubre que su novio tiene otra familia" onChange={(e) => setIdea(e.target.value)} /></label>
        <div className="row">
          <label>Duración<select value={secs} onChange={(e) => setSecs(+e.target.value)}>{DURS.map((d) => <option key={d.v} value={d.v}>{d.l}</option>)}</select></label>
          <label>Idioma<select value={lang} onChange={(e) => setLang(e.target.value)}>
            <option>español latino (Colombia)</option><option>inglés (Estados Unidos)</option><option>portugués (Brasil)</option>
          </select></label>
        </div>
        <label>Escenas animadas con IA (Hugging Face, gratis ~5 por día)
          <select value={animar} onChange={(e) => setAnimar(+e.target.value)} disabled={!getHfToken()}>
            {[0, 1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 0 ? 'Ninguna (solo movimiento de cámara)' : `${n} escena${n > 1 ? 's' : ''}`}</option>)}
          </select>
          {!getHfToken() && <small>Pon tu token gratis de Hugging Face en Ajustes para activarlo.</small>}
        </label>
        <label className="check"><input type="checkbox" checked={novela} onChange={(e) => setNovela(e.target.checked)} /> Hacerlo novela por capítulos (termina en suspenso)</label>
        <button className="btn" disabled={busy} onClick={() => crear(false)}>{busy ? 'Creando…' : 'Crear video'}</button>
        {novela && story && !busy && <button className="btn ghost" onClick={() => crear(true)}>Crear capítulo {chapter + 1}</button>}
      </div>
      {status && <p className="notice">{status}</p>}
      {error && <p className="notice">⚠️ {error}</p>}
      {story && (
        <div className="card">
          <h3>{story.title}{novela ? ` · Capítulo ${chapter}` : ''}</h3>
          <p><b>Texto para publicar:</b> {story.description}</p>
          <p className="muted">{story.hashtags.map((h) => `#${h.replace(/^#/, '')}`).join(' ')}</p>
          <details><summary>Ver guion</summary>{story.scenes.map((s, i) => <p key={i}>{i + 1}. {s.narration}</p>)}</details>
        </div>
      )}
    </>
  )
}
