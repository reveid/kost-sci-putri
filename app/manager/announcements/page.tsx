import type { Metadata } from 'next'
import { AnnouncementsManager } from '@/components/announcements/announcements-manager'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { AnnouncementWithDetails, Branch } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Pengumuman Cabang',
}

export default async function ManagerAnnouncementsPage() {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const [{ data: allBranches }, { data: announcements }] = await Promise.all([
    profile.role === 'ADMIN'
      ? supabase
          .from('branches')
          .select('*')
          .order('name', { ascending: true })
          .returns<Branch[]>()
      : Promise.resolve({ data: branch ? [branch] : [] }),
    supabase
      .from('announcements')
      .select('*, branches (id, name)')
      .order('created_at', { ascending: false })
      .returns<AnnouncementWithDetails[]>(),
  ])

  const branches = allBranches ?? []

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Informasi Operasional
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Pengumuman {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Sampaikan pengumuman operasional dan kirim notifikasi langsung ke
          penghuni cabang Anda.
        </p>
      </div>

      <AnnouncementsManager
        announcements={announcements ?? []}
        branches={branches ?? []}
        canManage={true}
        isAdmin={profile.role === 'ADMIN'}
        lockedBranchId={profile.role === 'MANAGER' ? profile.branch_id : null}
      />
    </div>
  )
}
