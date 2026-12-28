import { AppShell } from '@/components/layout/app-shell'
import { requireRole } from '@/lib/auth'

export default async function ManagerLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])

  return (
    <AppShell section="manager" profile={profile} branchName={branch?.name}>
      {children}
    </AppShell>
  )
}
