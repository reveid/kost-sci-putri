import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import {
  getDashboardPathByRole,
  type Branch,
  type Profile,
  type UserRole,
} from '@/lib/types'

export async function requireRole(allowedRoles: UserRole[]): Promise<{
  profile: Profile
  branch: Branch | null
}> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>()

  if (!profile || !profile.is_active) {
    redirect('/login?error=inactive')
  }

  if (profile.must_change_password) {
    redirect('/change-password')
  }

  if (!allowedRoles.includes(profile.role)) {
    redirect(getDashboardPathByRole(profile.role))
  }

  let branch: Branch | null = null
  if (profile.branch_id) {
    const { data: branchData } = await supabase
      .from('branches')
      .select('*')
      .eq('id', profile.branch_id)
      .single<Branch>()
    branch = branchData ?? null
  }

  return { profile, branch }
}
