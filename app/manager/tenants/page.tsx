import type { Metadata } from 'next'
import { TenantsManager } from '@/components/tenants/tenants-manager'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, LeaseWithDetails, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Penghuni Cabang',
}

export default async function ManagerTenantsPage() {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const [{ data: allBranches }, { data: availableRooms }, { data: leases }] =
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
        .eq('status', 'AVAILABLE')
        .order('floor', { ascending: true })
        .order('room_number', { ascending: true })
        .returns<Room[]>(),
      supabase
        .from('leases')
        .select(
          `
          *,
          branches (id, name, address, is_deposit_enabled),
          rooms (id, room_number, floor, price_1m, price_3m, price_6m, price_12m, status),
          profiles (id, full_name, email, phone, ktp_url, is_active)
        `
        )
        .order('created_at', { ascending: false })
        .returns<LeaseWithDetails[]>(),
    ])

  const branches = allBranches ?? []

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Onboarding Penghuni
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Daftar Penghuni {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Buat akun penghuni baru, unggah KTP ke penyimpanan privat, dan kirim
          kredensial login via WhatsApp.
        </p>
      </div>

      <TenantsManager
        branches={branches ?? []}
        availableRooms={availableRooms ?? []}
        leases={leases ?? []}
        lockedBranchId={profile.role === 'MANAGER' ? profile.branch_id : null}
      />
    </div>
  )
}
