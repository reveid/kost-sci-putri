import type { Metadata } from 'next'
import { StatsOverview } from '@/components/dashboard/stats-overview'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Dashboard Pengelola',
}

export default async function ManagerDashboardPage() {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const [{ data: allBranches }, { data: rooms }, { data: activeLeases }] =
    await Promise.all([
      profile.role === 'ADMIN'
        ? supabase
            .from('branches')
            .select('*')
            .order('name', { ascending: true })
            .returns<Branch[]>()
        : Promise.resolve({ data: branch ? [branch] : [] }),
      supabase
        .from('rooms')
        .select('*')
        .order('room_number', { ascending: true })
        .returns<Room[]>(),
      supabase
        .from('leases')
        .select('id, branch_id, status')
        .in('status', ['ACTIVE', 'CHECKOUT_REQUESTED']),
    ])

  const branches = allBranches ?? []

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Operasional Cabang
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Dashboard Pengelola
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          {profile.role === 'ADMIN'
            ? 'Anda sedang melihat tampilan panel Pengelola untuk semua cabang.'
            : `Pantau ketersediaan kamar dan penghuni aktif di ${branch?.name ?? 'cabang Anda'}.`}
        </p>
      </div>

      <StatsOverview
        basePath="/manager"
        branches={branches ?? []}
        rooms={rooms ?? []}
        activeLeases={activeLeases ?? []}
        showAllBranchesFilter={
          profile.role === 'ADMIN' || (branches?.length ?? 0) > 1
        }
      />
    </div>
  )
}
