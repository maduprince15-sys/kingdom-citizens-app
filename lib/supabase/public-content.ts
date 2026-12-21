import { createClient } from '@supabase/supabase-js'

// Public presentation only: never forward member cookies or use an admin key.
// This is the existing backend, with its existing anonymous RLS permissions.
export function createPublicContentClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !key) return null
  try {
    return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } })
  } catch { return null }
}
