import { Link, Navigate, Route, Routes } from 'react-router-dom'
import type { ReactNode } from 'react'
import { useAuth } from './lib/auth'
import { supabase } from './lib/supabase'
import Home from './pages/Home'
import Login from './pages/Login'
import Panel from './pages/Panel'
import Ajustes from './pages/Ajustes'

function Private({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  if (!supabase) return <SetupNotice />
  if (loading) return <p className="center muted">Cargando…</p>
  return session ? children : <Navigate to="/entrar" replace />
}

function SetupNotice() {
  return (
    <div className="card narrow">
      <h2>Falta conectar Supabase</h2>
      <p>El administrador debe poner <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_ANON_KEY</code> en Cloudflare Pages. Mira el README.</p>
    </div>
  )
}

export default function App() {
  const { session } = useAuth()
  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand"><span className="logo">▶</span> ClipMaker</Link>
        <nav>
          {session ? (
            <>
              <Link to="/panel">Panel</Link>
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
          <Route path="/" element={<Home />} />
          <Route path="/entrar" element={supabase ? <Login /> : <SetupNotice />} />
          <Route path="/panel" element={<Private><Panel /></Private>} />
          <Route path="/ajustes" element={<Private><Ajustes /></Private>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <footer className="muted center">ClipMaker · Hecho en Colombia 🇨🇴</footer>
    </>
  )
}
