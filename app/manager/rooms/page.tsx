import type { Metadata } from 'next'
import { RoomsGrid } from '@/components/rooms/rooms-grid'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Daftar Kamar Cabang',
}

export default async function ManagerRoomsPage() {
  const { profile, branch } = await requireRole(['ADMIN', 'MANAGER'])
  const supabase = await createClient()

  const [{ data: allBranches }, { data: rooms }] = await Promise.all([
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
      .order('floor', { ascending: true })
      .order('room_number', { ascending: true })
      .returns<Room[]>(),
  ])

  const branches = allBranches ?? []

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Operasional Kamar
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Daftar Kamar {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          {profile.role === 'ADMIN'
            ? 'Anda membuka tampilan Pengelola. Gunakan menu Admin untuk mengedit tarif kamar.'
            : 'Pantau tarif dan perbarui status kamar (Kosong, Terisi, Perbaikan) pada cabang Anda.'}
        </p>
      </div>

      <RoomsGrid
        branches={branches ?? []}
        rooms={rooms ?? []}
        canManageTariff={false}
      />
    </div>
  )
}
