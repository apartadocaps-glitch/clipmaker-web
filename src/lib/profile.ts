import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'

export type Profile = { id: string; email: string; activo: boolean; plan: string; vence: string | null; es_admin: boolean; creado: string }

export function useProfile() {
  const { session } = useAuth()
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined)
  useEffect(() => {
    if (!session || !supabase) return
    supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle()
      .then(({ data }) => setProfile((data as Profile) ?? null))
  }, [session])
  const vencido = !!profile?.vence && new Date(profile.vence) < new Date(new Date().toDateString())
  return { profile, puedeUsar: !!profile && profile.activo && !vencido }
}
