import { useState } from 'react'
import { extractAudio, findClips, fmt, MAX_MINUTES, renderClip, videoDuration, type Clip } from '../lib/clips'
import { download } from '../lib/download'
import { remember, getProfile, LANGS } from '../lib/memory'
import StylePicker from './StylePicker'
import { DEFAULT_LOOK, type ClipLook } from '../lib/captionStyles'

const LOOK = 'clipmaker.look'

export default function Clips() {
  const [file, setFile] = useState<File | null>(null)
  const [count, setCount] = useState(5)
  const [len, setLen] = useState('30-60')
  const [topic, setTopic] = useState('')
  const [lang, setLang] = useState(getProfile().idioma || 'español latino')
  const [look, setLookState] = useState<ClipLook>({ ...DEFAULT_LOOK, ...JSON.parse(localStorage.getItem(LOOK) ?? '{}') })
  const setLook = (l: ClipLook) => { setLookState(l); localStorage.setItem(LOOK, JSON.stringify(l)) }
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  const [clips, setClips] = useState<Clip[]>([])
  const [busy, setBusy] = useState(false)
  const [rendering, setRendering] = useState<Record<number, number>>({})

  async function analizar() {
    if (!file) return
    setBusy(true); setError(''); setClips([])
    try {
      const dur = await videoDuration(file)
      if (dur > MAX_MINUTES * 60) throw new Error(`El video dura más de ${MAX_MINUTES} minutos. Córtalo en partes.`)
      const [minSec, maxSec] = len.split('-').map(Number)
      const audio = () => extractAudio(file, (p) => setStatus(`Sacando el audio… ${Math.round(p * 100)}%`))
      setClips(await findClips(file, audio, { count, minSec, maxSec, topic, lang }, setStatus))
      setStatus('')
    } catch (e) {
      setError((e as Error).message); setStatus('')
    } finally { setBusy(false) }
  }

  async function exportar(i: number) {
    if (!file) return
    setRendering((r) => ({ ...r, [i]: 0 }))
    try {
      const blob = await renderClip(file, clips[i], look, (p) => setRendering((r) => ({ ...r, [i]: p })))
      download(blob, clips[i].title)
      remember(clips[i].title)
    } catch (e) { setError((e as Error).message) }
    setRendering((r) => { const n = { ...r }; delete n[i]; return n })
  }

  return (
    <>
      <h1>✂️ Clips virales</h1>
      <p className="muted">Sube un video largo (entrevista, podcast, en vivo). La IA encuentra los mejores momentos y los convierte en videos verticales con subtítulos. La cámara sigue la cara de quien habla, los subtítulos se resaltan palabra por palabra y te damos el texto para publicar. Todo se procesa en tu computador, y si vuelves a analizar el mismo video sale al instante.</p>
      <div className="card form">
        <label>Tu video (MP4 o MOV)<input type="file" accept="video/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
        <div className="row">
          <label>Cuántos clips<select value={count} onChange={(e) => setCount(+e.target.value)}>{[3, 5, 8, 10].map((n) => <option key={n}>{n}</option>)}</select></label>
          <label>Duración<select value={len} onChange={(e) => setLen(e.target.value)}><option value="15-30">15 a 30 s</option><option value="30-60">30 a 60 s</option><option value="60-90">60 a 90 s</option></select></label>
        </div>
        <label>Idioma de títulos y textos<select value={lang} onChange={(e) => setLang(e.target.value)}>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></label>
        <label>Tema de tu página (opcional)<input value={topic} placeholder="Ej: motivación, chismes, fútbol, recetas" onChange={(e) => setTopic(e.target.value)} /></label>
        <button className="btn" disabled={!file || busy} onClick={analizar}>{busy ? 'Trabajando…' : 'Buscar los mejores momentos'}</button>
      </div>
      <StylePicker look={look} onChange={setLook} />
      {status && <p className="notice">{status}</p>}
      {error && <p className="notice">⚠️ {error}</p>}
      <div className="grid3">
        {clips.map((c, i) => (
          <div key={i} className="card">
            <b>{c.title}</b>
            <p className="muted">{fmt(c.start)} – {fmt(c.end)} · Viralidad {Math.round(c.score)}/100</p>
            <p>{c.reason}</p>
            <p className="muted">“{c.hook}”</p>
            <details><summary>Texto para publicar</summary>
              <p>{c.description}</p><p className="muted">{(c.hashtags ?? []).map((h) => `#${h.replace(/^#/, '')}`).join(' ')}</p>
              <button className="link" onClick={() => navigator.clipboard.writeText(`${c.title}\n\n${c.description}\n\n${(c.hashtags ?? []).map((h) => `#${h.replace(/^#/, '')}`).join(' ')}`)}>📋 Copiar</button>
            </details>
            <button className="btn small" disabled={i in rendering} onClick={() => exportar(i)}>
              {i in rendering ? (rendering[i] === 0 ? 'Buscando la cara…' : `Creando… ${Math.round(rendering[i] * 100)}%`) : 'Descargar reel vertical'}
            </button>
          </div>
        ))}
      </div>
    </>
  )
}
