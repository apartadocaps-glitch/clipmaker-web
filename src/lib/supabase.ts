import { createClient, type SupabaseClient } from '@supabase/supabase-js'

// Valores públicos del proyecto de Supabase (la clave "publishable" está hecha para ir en el navegador).
// Se pueden cambiar con variables de entorno sin tocar el código.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://stjaqupgqaqizhgjqciu.supabase.co'
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || 'sb_publishable_nAJvslu-hpGZ0VDYgEmdrA_vHnRPOkU'

/** null cuando aún no se han puesto las claves de Supabase. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null
