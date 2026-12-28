import { AppShell } from '@/components/layout/app-shell'
import { requireRole } from '@/lib/auth'

export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { profile, branch } = await requireRole(['ADMIN'])

  return (
    <AppShell section="admin" profile={profile} branchName={branch?.name}>
      {children}
    </AppShell>
  )
}
