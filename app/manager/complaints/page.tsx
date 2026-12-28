import type { Metadata } from 'next'
import { StaffComplaintsClient } from '@/components/complaints/staff-complaints-client'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, ComplaintWithDetails } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Komplain Cabang',
}

export default async function ManagerComplaintsPage() {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const [{ data: allBranches }, { data: complaints }] = await Promise.all([
    profile.role === 'ADMIN'
      ? supabase
          .from('branches')
          .select('*')
          .order('name', { ascending: true })
          .returns<Branch[]>()
      : Promise.resolve({ data: branch ? [branch] : [] }),
    supabase
      .from('complaints')
      .select(
        `
        *,
        branches (id, name),
        rooms (id, room_number, floor),
        profiles (id, full_name, email, phone)
      `
      )
      .order('created_at', { ascending: false })
      .returns<ComplaintWithDetails[]>(),
  ])

  const branches = allBranches ?? []

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Layanan Cabang
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Tiket Komplain {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Tinjau laporan kerusakan penghuni, perbarui status perbaikan, dan
          kirim catatan penanganan.
        </p>
      </div>

      <StaffComplaintsClient
        branches={branches ?? []}
        complaints={complaints ?? []}
      />
    </div>
  )
}
