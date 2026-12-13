import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'

export default function Login() {
  const { session } = useAuth()
  const [mode, setMode] = useState<'entrar' | 'registro'>('entrar')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/panel" replace />

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setMsg('')
    const { error } =
      mode === 'entrar'
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${location.origin}/panel` } })
    setBusy(false)
    if (error) setMsg(traducir(error.message))
    else if (mode === 'registro') setMsg('Listo. Revisa tu correo y confirma tu cuenta para entrar.')
  }

  return (
    <div className="card narrow">
      <h2>{mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</h2>
      <form onSubmit={submit} className="form">
        <label>Correo<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Contraseña<input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        <button className="btn" disabled={busy}>{busy ? 'Un momento…' : mode === 'entrar' ? 'Entrar' : 'Crear cuenta'}</button>
      </form>
      {msg && <p className="notice">{msg}</p>}
      <button className="link" onClick={() => { setMode(mode === 'entrar' ? 'registro' : 'entrar'); setMsg('') }}>
        {mode === 'entrar' ? '¿No tienes cuenta? Créala aquí' : '¿Ya tienes cuenta? Entra aquí'}
      </button>
    </div>
  )
}

function traducir(m: string) {
  if (/invalid login/i.test(m)) return 'Correo o contraseña incorrectos.'
  if (/not confirmed/i.test(m)) return 'Primero confirma tu correo (revisa tu bandeja de entrada).'
  if (/already registered/i.test(m)) return 'Ese correo ya tiene cuenta. Entra con tu contraseña.'
  return m
}
