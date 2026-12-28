import type { Metadata } from 'next'
import { StatsOverview } from '@/components/dashboard/stats-overview'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Dashboard Admin',
}

export default async function AdminDashboardPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: rooms }, { data: activeLeases }] =
    await Promise.all([
      supabase
        .from('branches')
        .select('*')
        .order('name', { ascending: true })
        .returns<Branch[]>(),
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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Ringkasan Properti
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Dashboard Pemilik
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pantau tingkat hunian dan operasional seluruh cabang Kost SCI Putri.
        </p>
      </div>

      <StatsOverview
        basePath="/admin"
        branches={branches ?? []}
        rooms={rooms ?? []}
        activeLeases={activeLeases ?? []}
        showAllBranchesFilter={true}
      />
    </div>
  )
}
