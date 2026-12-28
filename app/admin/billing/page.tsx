import type { Metadata } from 'next'
import { BillingMonitor } from '@/components/billing/billing-monitor'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  getTodayWibIso,
  type Branch,
  type InvoiceWithDetails,
} from '@/lib/types'

export const metadata: Metadata = {
  title: 'Monitoring Tagihan',
}

export default async function AdminBillingPage() {
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: invoices }] = await Promise.all([
    supabase
      .from('branches')
      .select('*')
      .order('name', { ascending: true })
      .returns<Branch[]>(),
    supabase
      .from('invoices')
      .select(
        `
        *,
        branches (id, name),
        profiles (id, full_name, email, phone),
        leases (id, billing_cycle_months, rooms (id, room_number, floor))
      `
      )
      .order('created_at', { ascending: false })
      .returns<InvoiceWithDetails[]>(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Penagihan &amp; Pembayaran
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Monitoring Tagihan
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pantau status pembayaran sewa, iuran sukarela, dan uji simulasi cron
          pengingat H-3/H-2/H-1 di seluruh cabang Kost SCI Putri.
        </p>
      </div>

      <BillingMonitor
        branches={branches ?? []}
        invoices={invoices ?? []}
        todayWibIso={getTodayWibIso()}
        isAdminMode={true}
      />
    </div>
  )
}
