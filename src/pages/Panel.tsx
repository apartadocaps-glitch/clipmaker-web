import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { getGeminiKey } from '../lib/settings'

export default function Panel() {
  const { session } = useAuth()
  return (
    <>
      <h1>Hola 👋</h1>
      <p className="muted">{session?.user.email}</p>
      {!getGeminiKey() && <div className="notice">Para usar la IA, pon tu clave gratis de Gemini en <Link to="/ajustes">Ajustes</Link>.</div>}
      <section className="grid3">
        <Link to="/clips" className="card hover"><h3>✂️ Clips</h3><p>Saca los mejores momentos de un video largo, en vertical y con subtítulos.</p></Link>
        <Link to="/historias" className="card hover"><h3>🎬 Historias con IA</h3><p>Novelas de animales, frutas, cuentos, inglés y más, con voz e imágenes.</p></Link>
        <Link to="/tendencias" className="card hover"><h3>📰 Tendencias</h3><p>Lo que se busca hoy en Colombia y otros países, con ideas de video.</p></Link>
      </section>
      <div className="card"><h3>📅 Consejo de constancia</h3><p>Publica al menos 1 clip y 1 historia cada día a la misma hora. Revisa Tendencias en la mañana y crea sobre el tema más buscado.</p></div>
    </>
  )
}
