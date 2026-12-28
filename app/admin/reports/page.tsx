import type { Metadata } from 'next'
import { FinancialReportsClient } from '@/components/reports/financial-reports-client'
import { requireRole } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import {
  getTodayWibIso,
  type Branch,
  type InvoiceWithDetails,
} from '@/lib/types'

export const metadata: Metadata = {
  title: 'Laporan Keuangan',
}

export default async function AdminReportsPage() {
  // Khusus ADMIN saja — Manager dan Tenant ditolak otomatis
  await requireRole(['ADMIN'])
  const supabase = await createClient()

  const [{ data: branches }, { data: invoices }, { data: heldDeposits }] =
    await Promise.all([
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
      supabase
        .from('leases')
        .select('id, branch_id, deposit_amount, deposit_status')
        .eq('deposit_status', 'HELD'),
    ])

  const currentYear = Number(getTodayWibIso().slice(0, 4))

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <p className="text-xs font-semibold uppercase tracking-widest text-[#CBAB58]">
          Analisis Arus Kas Pemilik
        </p>
        <h1 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-[#132147]">
          Laporan Keuangan
        </h1>
        <p className="mt-1 text-sm text-[#5B6478]">
          Pemisahan pendapatan sewa utama, iuran sukarela dispenser &amp; gas,
          tagihan tertunggak, dan dana deposit yang ditahan di seluruh cabang.
        </p>
      </div>

      <FinancialReportsClient
        branches={branches ?? []}
        invoices={invoices ?? []}
        heldDepositLeases={heldDeposits ?? []}
        currentYear={currentYear}
      />
    </div>
  )
}
