import { AppShell } from '@/components/layout/app-shell'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { NotificationItem } from '@/lib/types'

export default async function ManagerLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const { data: notifications } = await supabase
    .from('notifications')
    .select('*')
    .eq('user_id', profile.id)
    .order('created_at', { ascending: false })
    .limit(20)
    .returns<NotificationItem[]>()

  return (
    <AppShell
      section="manager"
      profile={profile}
      branchName={branch?.name}
      notifications={notifications ?? []}
    >
      {children}
    </AppShell>
  )
}
