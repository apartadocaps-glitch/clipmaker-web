import { Link } from 'react-router-dom'
import { TEMPLATES } from '../lib/templates'

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Crea videos que se monetizan, <span className="accent">todos los días</span></h1>
        <p className="lead">Clips virales de tus videos largos, novelas y cuentos con IA, y las tendencias de hoy en Colombia para que nunca te quedes sin ideas. Para Facebook y YouTube.</p>
        <Link to="/entrar" className="btn">Empieza gratis</Link>
      </section>
      <section className="grid3">
        <div className="card"><h3>✂️ Clips</h3><p>Sube un video largo y saca los mejores momentos en formato vertical con subtítulos.</p></div>
        <div className="card"><h3>🎬 Historias con IA</h3><p>Elige una plantilla, escribe una idea y la IA arma guion, imágenes, voz y subtítulos.</p></div>
        <div className="card"><h3>📰 Tendencias</h3><p>Noticias y temas del momento en Colombia y el mundo, con ideas de video listas.</p></div>
      </section>
      <h2 className="center">Plantillas</h2>
      <section className="grid5">
        {TEMPLATES.map((t) => (
          <div key={t.id} className="tile"><span className="emoji">{t.emoji}</span><b>{t.name}</b></div>
        ))}
      </section>
    </>
  )
}
