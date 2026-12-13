import { useEffect, useState } from 'react'
import { geminiJson } from '../lib/gemini'

type Item = { title: string; link: string; extra: string }
type Idea = { tema: string; titulo: string; gancho: string; formato: string; plantilla: string }
const PAISES = { CO: '🇨🇴 Colombia', MX: '🇲🇽 México', AR: '🇦🇷 Argentina', PE: '🇵🇪 Perú', VE: '🇻🇪 Venezuela', ES: '🇪🇸 España', US: '🇺🇸 EE. UU. (latinos)' }
const SEEN = 'clipmaker.trendsSeen'

async function load(pais: string, tipo: string): Promise<Item[]> {
  const xml = await (await fetch(`/api/feed?pais=${pais}&tipo=${tipo}`)).text()
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  return [...doc.querySelectorAll('item')].slice(0, 20).map((it) => ({
    title: it.querySelector('title')?.textContent ?? '',
    link: it.querySelector('link')?.textContent ?? '',
    extra: it.getElementsByTagName('ht:approx_traffic')[0]?.textContent ?? it.querySelector('source')?.textContent ?? '',
  }))
}

/** Plan B gratis: lo más leído hoy en Wikipedia en español. */
async function wikiTop(): Promise<Item[]> {
  const d = new Date(Date.now() - 86_400_000)
  const ymd = `${d.getUTCFullYear()}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`
  const j = await (await fetch(`https://api.wikimedia.org/feed/v1/wikipedia/es/featured/${ymd}`)).json()
  return (j.mostread?.articles ?? [])
    .filter((a: { title: string }) => !/^(Especial|Wikipedia|Anexo):/.test(a.title))
    .slice(0, 20)
    .map((a: { normalizedtitle: string; views: number; content_urls?: { desktop?: { page?: string } } }) => ({ title: a.normalizedtitle, link: a.content_urls?.desktop?.page ?? '', extra: `${a.views.toLocaleString('es-CO')} lecturas` }))
}

export default function Tendencias() {
  const [pais, setPais] = useState('CO')
  const [trends, setTrends] = useState<Item[]>([])
  const [news, setNews] = useState<Item[]>([])
  const [ideas, setIdeas] = useState<Idea[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [avisos, setAvisos] = useState(typeof Notification !== 'undefined' && Notification.permission === 'granted')

  useEffect(() => {
    let alive = true
    const refresh = async () => {
      let [t, n] = await Promise.all([load(pais, 'tendencias').catch(() => []), load(pais, 'noticias').catch(() => [])])
      if (!t.length) t = await wikiTop().catch(() => [])
      if (!alive) return
      setTrends(t); setNews(n)
      // Aviso de tendencias nuevas.
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN) ?? '[]')
      const nuevas = t.filter((x) => !seen.includes(x.title))
      if (seen.length && nuevas.length && Notification.permission === 'granted')
        new Notification('🔥 Nueva tendencia', { body: nuevas.slice(0, 3).map((x) => x.title).join(' · ') })
      localStorage.setItem(SEEN, JSON.stringify(t.map((x) => x.title)))
    }
    refresh()
    const id = setInterval(refresh, 30 * 60 * 1000)
    return () => { alive = false; clearInterval(id) }
  }, [pais])

  async function pedirIdeas() {
    setBusy(true); setError('')
    try {
      const temas = [...trends.slice(0, 10), ...news.slice(0, 10)].map((x) => `- ${x.title}`).join('\n')
      const r = await geminiJson<{ ideas: Idea[] }>([{ text: `Eres estratega de contenido para páginas de Facebook y YouTube que monetizan en ${PAISES[pais as keyof typeof PAISES]}.
Con estas tendencias y noticias de hoy:
${temas}
Propón 8 ideas de video para publicar HOY y mantener la constancia. Evita contenido engañoso, de odio o que viole las normas de monetización.
Para cada una: tema, titulo viral, gancho (primera frase), formato (clip, historia IA, explicativo, reacción, etc.) y plantilla sugerida (una de: novela de animales, novela de frutas, drama familiar, moraleja, infantil, explicativo, stickman, brain rot, familia).` }],
        { type: 'object', properties: { ideas: { type: 'array', items: { type: 'object', properties: { tema: { type: 'string' }, titulo: { type: 'string' }, gancho: { type: 'string' }, formato: { type: 'string' }, plantilla: { type: 'string' } }, required: ['tema', 'titulo', 'gancho', 'formato', 'plantilla'] } } }, required: ['ideas'] })
      setIdeas(r.ideas)
    } catch (e) { setError((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <h1>📰 Tendencias e ideas</h1>
      <div className="row">
        <select value={pais} onChange={(e) => setPais(e.target.value)}>{Object.entries(PAISES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
        <button className="btn" disabled={busy || !trends.length && !news.length} onClick={pedirIdeas}>{busy ? 'Pensando…' : '💡 Dame ideas de video para hoy'}</button>
        {!avisos && typeof Notification !== 'undefined' && <button className="btn ghost" onClick={async () => setAvisos((await Notification.requestPermission()) === 'granted')}>🔔 Activar avisos</button>}
      </div>
      <p className="muted">Se actualiza cada 30 minutos mientras tengas la página abierta. Con los avisos activos te llega una notificación cuando aparece una tendencia nueva.</p>
      {error && <p className="notice">⚠️ {error}</p>}
      {ideas.length > 0 && (
        <div className="grid3">{ideas.map((i, k) => (
          <div key={k} className="card"><small className="muted">{i.tema} · {i.formato} · {i.plantilla}</small><h3>{i.titulo}</h3><p>“{i.gancho}”</p></div>
        ))}</div>
      )}
      <div className="grid3">
        <div className="card"><h3>🔥 Lo más buscado</h3>{trends.length ? trends.map((x, i) => <p key={i}>{i + 1}. {x.title} <small className="muted">{x.extra}</small></p>) : <p className="muted">Cargando…</p>}</div>
        <div className="card" style={{ gridColumn: 'span 2' }}><h3>🗞️ Noticias</h3>{news.length ? news.map((x, i) => <p key={i}><a href={x.link} target="_blank" rel="noreferrer">{x.title}</a></p>) : <p className="muted">Cargando…</p>}</div>
      </div>
    </>
  )
}
