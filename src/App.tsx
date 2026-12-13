import { Link, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './lib/auth'
import { supabase } from './lib/supabase'
import { useProfile } from './lib/profile'
import Home from './pages/Home'
import Login from './pages/Login'
import Panel from './pages/Panel'
import Ajustes from './pages/Ajustes'
import Clips from './pages/Clips'
import Historias from './pages/Historias'
import Tendencias from './pages/Tendencias'
import Admin from './pages/Admin'

function Private({ children, admin = false }: { children: ReactNode; admin?: boolean }) {
  const { session, loading } = useAuth()
  const { profile, puedeUsar } = useProfile()
  if (loading || (session && profile === undefined)) return <p className="center muted">Cargando…</p>
  if (!session) return <Navigate to="/entrar" replace />
  if (admin && !profile?.es_admin) return <Navigate to="/panel" replace />
  if (!puedeUsar) return (
    <div className="card narrow">
      <h2>Tu cuenta está pendiente ⏳</h2>
      <p>Ya te registraste. Para empezar a crear, pide que activen tu cuenta (o que la renueven si se venció).</p>
    </div>
  )
  return children
}

export default function App() {
  const { session } = useAuth()
  const { profile } = useProfile()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><span className="logo">▶</span> ClipMaker</Link>
        <nav>
          {session ? (
            <>
              <Link to="/clips">Clips</Link>
              <Link to="/historias">Historias</Link>
              <Link to="/tendencias">Tendencias</Link>
              {profile?.es_admin && <Link to="/admin">Clientes</Link>}
              <Link to="/ajustes">Ajustes</Link>
              <button className="link" onClick={() => supabase?.auth.signOut()}>Salir</button>
            </>
          ) : (
            <Link to="/entrar" className="btn small">Entrar</Link>
          )}
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={session ? <Navigate to="/panel" replace /> : <Home />} />
          <Route path="/entrar" element={<Login />} />
          <Route path="/panel" element={<Private><Panel /></Private>} />
          <Route path="/clips" element={<Private><Clips /></Private>} />
          <Route path="/historias" element={<Private><Historias /></Private>} />
          <Route path="/tendencias" element={<Private><Tendencias /></Private>} />
          <Route path="/ajustes" element={<Private><Ajustes /></Private>} />
          <Route path="/admin" element={<Private admin><Admin /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="muted center">ClipMaker · Hecho en Colombia 🇨🇴</footer>
    </>
  )
}
