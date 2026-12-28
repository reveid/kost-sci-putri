import type { Metadata } from 'next'
import { TenantComplaintsClient } from '@/components/complaints/tenant-complaints-client'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import type { ComplaintWithDetails } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Lapor Kerusakan',
}

export default async function TenantComplaintsPage() {
  const { profile } = await requireRole(['TENANT'])
  const supabase = await createClient()

  const [{ data: complaints }, { data: activeLease }] = await Promise.all([
    supabase
      .from('complaints')
      .select(
        `
        *,
        rooms (id, room_number, floor),
        branches (id, name)
      `
      )
      .eq('tenant_id', profile.id)
      .order('created_at', { ascending: false })
      .returns<ComplaintWithDetails[]>(),
    supabase
      .from('leases')
      .select('id')
      .eq('tenant_id', profile.id)
      .in('status', ['ACTIVE', 'CHECKOUT_REQUESTED'])
      .limit(1)
      .maybeSingle(),
  ])

  return (
    <TenantComplaintsClient
      complaints={complaints ?? []}
      hasActiveLease={Boolean(activeLease)}
    />
  )
}
