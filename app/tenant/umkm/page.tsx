import type { Metadata } from 'next'
import { UmkmDirectory } from '@/components/umkm/umkm-directory'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { Branch, LocalUmkmWithBranch } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Direktori UMKM Sekitar',
}

export default async function TenantUmkmPage() {
  const { profile } = await requireRole(['TENANT'])
  const supabase = await createClient()

  // Ambil seluruh cabang & seluruh UMKM lintas cabang (Kost SCI 1-4) tanpa filter branch_id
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
          Rekomendasi Area Kost SCI 1 – 4
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Direktori UMKM Sekitar
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Temukan laundry, warung makan, fotokopi, dan apotek di sekitar Kost
          SCI 1–4 lalu hubungi via WhatsApp atau buka lokasi di Google Maps.
        </p>
      </div>

      <UmkmDirectory
        items={umkmList ?? []}
        branches={branches ?? []}
        canManage={false}
        highlightBranchId={profile.branch_id}
      />
    </div>
  )
}
