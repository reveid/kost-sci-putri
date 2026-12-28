import 'server-only'
import { createClient } from '@supabase/supabase-js'

/**
 * Supabase Admin Client menggunakan SUPABASE_SERVICE_ROLE_KEY.
 * HANYA boleh dipanggil di Server Actions / Route Handlers.
 * Mem-bypass Row Level Security (RLS) — gunakan dengan hati-hati.
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error(
      'Konfigurasi NEXT_PUBLIC_SUPABASE_URL atau SUPABASE_SERVICE_ROLE_KEY belum diatur.'
    )
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
