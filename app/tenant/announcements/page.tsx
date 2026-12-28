import type { Metadata } from 'next'
import { AnnouncementsManager } from '@/components/announcements/announcements-manager'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { AnnouncementWithDetails } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Pengumuman Kost',
}

export default async function TenantAnnouncementsPage() {
  const { branch } = await requireRole(['TENANT'])
  const supabase = await createClient()

  const { data: announcements } = await supabase
    .from('announcements')
    .select('*, branches (id, name)')
    .order('created_at', { ascending: false })
    .returns<AnnouncementWithDetails[]>()

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Papan Informasi
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Pengumuman {branch ? `— ${branch.name}` : 'Kost SCI Putri'}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Kabar terbaru, jadwal perawatan fasilitas, dan imbauan resmi dari
          pengelola kost.
        </p>
      </div>

      <AnnouncementsManager
        announcements={announcements ?? []}
        branches={[]}
        canManage={false}
        isAdmin={false}
      />
    </div>
  )
}
