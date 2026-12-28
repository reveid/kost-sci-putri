import type { Metadata } from 'next'
import { StaffComplaintsClient } from '@/components/complaints/staff-complaints-client'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, ComplaintWithDetails } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Tiket Komplain',
}

export default async function AdminComplaintsPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: complaints }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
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

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Operasional Fasilitas
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Tiket Komplain &amp; Perbaikan
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pantau dan tindak lanjuti laporan kerusakan fasilitas dari seluruh
          cabang Kost SCI 1 – 4.
        </p>
      </div>

      <StaffComplaintsClient
        branches={branches ?? []}
        complaints={complaints ?? []}
      />
    </div>
  )
}
