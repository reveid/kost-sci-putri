import type { Metadata } from 'next'
import { RoomsGrid } from '@/components/rooms/rooms-grid'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Manajemen Kamar',
}

export default async function AdminRoomsPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: rooms }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
    supabase
      .from('rooms')
      .select('*')
      .order('floor', { ascending: true })
      .order('room_number', { ascending: true })
      .returns<Room[]>(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Inventaris Unit
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Manajemen Kamar &amp; Tarif
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Tambah unit kamar, kelola tarif paket 1/3/6/12 bulan, dan pantau
          ketersediaan seluruh cabang.
        </p>
      </div>

      <RoomsGrid
        branches={branches ?? []}
        rooms={rooms ?? []}
        canManageTariff={true}
      />
    </div>
  )
}
