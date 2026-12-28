import type { Metadata } from 'next'
import { UmkmDirectory } from '@/components/umkm/umkm-directory'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, LocalUmkmWithBranch } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Direktori UMKM Sekitar',
}

export default async function AdminUmkmPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: umkmList }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
    supabase
      .from('local_umkm')
      .select('*, branches (id, name)')
      .order('name', { ascending: true })
      .returns<LocalUmkmWithBranch[]>(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Direktori Komunitas
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Direktori UMKM Sekitar
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Kelola daftar usaha lokal (laundry, warung makan, fotokopi, apotek) di
          sekitar seluruh cabang Kost SCI Putri.
        </p>
      </div>

      <UmkmDirectory
        items={umkmList ?? []}
        branches={branches ?? []}
        canManage={true}
      />
    </div>
  )
}
