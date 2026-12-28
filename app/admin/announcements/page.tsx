import type { Metadata } from 'next'
import { AnnouncementsManager } from '@/components/announcements/announcements-manager'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { AnnouncementWithDetails, Branch } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Pengumuman Kost',
}

export default async function AdminAnnouncementsPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: announcements }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
    supabase
      .from('announcements')
      .select('*, branches (id, name)')
      .order('created_at', { ascending: false })
      .returns<AnnouncementWithDetails[]>(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Komunikasi Penghuni
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Pengumuman Kost
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Terbitkan informasi untuk cabang tertentu atau seluruh cabang Kost SCI
          1 – 4 sekaligus.
        </p>
      </div>

      <AnnouncementsManager
        announcements={announcements ?? []}
        branches={branches ?? []}
        canManage={true}
        isAdmin={true}
      />
    </div>
  )
}
