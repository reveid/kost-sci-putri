import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getDashboardPathByRole, type UserRole } from '@/lib/types'

export default async function HomePage() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    redirect('/login')
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, must_change_password, is_active')
    .eq('id', user.id)
    .single()

  if (!profile || !profile.is_active) {
    redirect('/login')
  }

  if (profile.must_change_password) {
    redirect('/change-password')
  }

  redirect(getDashboardPathByRole(profile.role as UserRole))
}
