import type { Metadata } from 'next'
import { TenantBillingClient } from '@/components/billing/tenant-billing-client'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { getTodayWibIso, type InvoiceWithDetails } from '@/lib/types'

export const metadata: Metadata = {
  title: 'Tagihan & Pembayaran',
}

export default async function TenantBillingPage({
  searchParams,
}: {
  searchParams: Promise<{ order_id?: string }>
}) {
  const [{ profile }, params] = await Promise.all([
    requireRole(['TENANT']),
    searchParams,
  ])
  const supabase = await createClient()

  const { data: invoices } = await supabase
    .from('invoices')
    .select(
      `
      *,
      branches (id, name),
      leases (id, billing_cycle_months, rooms (id, room_number, floor))
    `
    )
    .eq('tenant_id', profile.id)
    .order('created_at', { ascending: false })
    .returns<InvoiceWithDetails[]>()

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Pembayaran Digital
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Tagihan &amp; Iuran Sukarela
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pantau tagihan sewa kamar, berpartisipasi pada iuran sukarela
          dispenser &amp; gas, dan unduh kuitansi pembayaran resmi.
        </p>
      </div>

      <TenantBillingClient
        invoices={invoices ?? []}
        tenantName={profile.full_name}
        tenantEmail={profile.email}
        todayWibIso={getTodayWibIso()}
        midtransClientKey={process.env.NEXT_PUBLIC_MIDTRANS_CLIENT_KEY ?? ''}
        midtransIsProduction={process.env.MIDTRANS_IS_PRODUCTION === 'true'}
        initialOrderId={params.order_id ?? null}
      />
    </div>
  )
}
