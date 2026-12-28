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
  title: 'Status Tagihan Cabang',
}

export default async function ManagerBillingPage() {
  const { branch } = await requireRole(['ADMIN', 'MANAGER'])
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
          Pantauan Pembayaran
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Status Tagihan {branch ? `— ${branch.name}` : ''}
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pantau daftar penghuni yang sudah melunasi tagihan dan yang masih
          menunggu pembayaran pada cabang Anda.
        </p>
      </div>

      <BillingMonitor
        branches={branches ?? []}
        invoices={invoices ?? []}
        todayWibIso={getTodayWibIso()}
        isAdminMode={false}
      />
    </div>
  )
}
