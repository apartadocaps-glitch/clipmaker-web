import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/profile'

export default function Admin() {
  const [rows, setRows] = useState<Profile[]>([])
  const load = () => supabase?.from('profiles').select('*').order('creado', { ascending: false }).then(({ data }) => setRows((data as Profile[]) ?? []))
  useEffect(() => { load() }, [])
  async function save(p: Profile, patch: Partial<Profile>) {
    await supabase?.from('profiles').update(patch).eq('id', p.id)
    load()
  }
  return (
    <>
      <h1>👑 Mis clientes</h1>
      <p className="muted">Activa a quien te pague y ponle fecha de vencimiento. Cuando vence, la app le pide renovar.</p>
      <div className="card" style={{ overflowX: 'auto' }}>
        <table>
          <thead><tr><th>Correo</th><th>Activo</th><th>Plan</th><th>Vence</th></tr></thead>
          <tbody>{rows.map((p) => (
            <tr key={p.id}>
              <td>{p.email}{p.es_admin ? ' (tú)' : ''}</td>
              <td><input type="checkbox" checked={p.activo} onChange={(e) => save(p, { activo: e.target.checked })} /></td>
              <td><select value={p.plan} onChange={(e) => save(p, { plan: e.target.value })}><option>prueba</option><option>mensual</option><option>anual</option></select></td>
              <td><input type="date" value={p.vence ?? ''} onChange={(e) => save(p, { vence: e.target.value || null })} /></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
    </>
  )
}
