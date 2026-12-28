import type { Metadata } from 'next'
import { UmkmDirectory } from '@/components/umkm/umkm-directory'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { LocalUmkmWithBranch } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Direktori UMKM Sekitar',
}

export default async function TenantUmkmPage() {
  const { branch } = await requireRole(['TENANT'])
  const supabase = await createClient()

  const { data: umkmList } = await supabase
    .from('local_umkm')
    .select('*, branches (id, name)')
    .order('name', { ascending: true })
    .returns<LocalUmkmWithBranch[]>()

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Rekomendasi Sekitar Kost
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Direktori UMKM {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Temukan laundry, warung makan, fotokopi, dan apotek terdekat lalu
          hubungi langsung via WhatsApp.
        </p>
      </div>

      <UmkmDirectory
        items={umkmList ?? []}
        branches={[]}
        canManage={false}
      />
    </div>
  )
}
