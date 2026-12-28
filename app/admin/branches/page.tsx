import type { Metadata } from 'next'
import { BranchesManager } from '@/components/branches/branches-manager'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, Room } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Manajemen Cabang',
}

export default async function AdminBranchesPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: rooms }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
    supabase.from('rooms').select('*').returns<Room[]>(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Master Data Properti
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Manajemen Cabang
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Kelola identitas, alamat, dan kebijakan uang deposit untuk seluruh
          cabang Kost SCI Putri.
        </p>
      </div>

      <BranchesManager branches={branches ?? []} rooms={rooms ?? []} />
    </div>
  )
}
