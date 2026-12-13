import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { getGeminiKey } from '../lib/settings'
import { TEMPLATES } from '../lib/templates'

export default function Panel() {
  const { session } = useAuth()
  const hasKey = !!getGeminiKey()
  return (
    <>
      <h1>Hola 👋</h1>
      <p className="muted">{session?.user.email}</p>
      {!hasKey && (
        <div className="notice">
          Para usar la IA, pon tu clave gratis de Gemini en <Link to="/ajustes">Ajustes</Link>.
        </div>
      )}
      <section className="grid3">
        <div className="card"><h3>✂️ Clips</h3><p>Muy pronto (Fase 2).</p></div>
        <div className="card"><h3>🎬 Historias con IA</h3><p>Muy pronto (Fase 3).</p></div>
        <div className="card"><h3>📰 Tendencias</h3><p>Muy pronto (Fase 5).</p></div>
      </section>
      <h2>Plantillas que vienen</h2>
      <section className="grid5">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="tile" title={t.desc}><span className="emoji">{t.emoji}</span><b>{t.name}</b><small>{t.desc}</small></div>
        ))}
      </section>
    </>
  )
}
