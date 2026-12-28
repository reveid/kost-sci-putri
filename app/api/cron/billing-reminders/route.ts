import crypto from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { sendNotification } from '@/lib/notifications/adapter'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import {
  diffDaysIso,
  formatDateId,
  formatRupiah,
  getRoomPriceByCycle,
  getTodayWibIso,
  type BillingCycleMonths,
  type UserRole,
} from '@/lib/types'

interface ActiveLeaseRow {
  id: string
  tenant_id: string
  room_id: string
  branch_id: string
  billing_cycle_months: BillingCycleMonths
  next_due_date: string
  profiles: {
    is_active: boolean
  } | null
  rooms: {
    room_number: string
    price_1m: number
    price_3m: number
    price_6m: number
    price_12m: number
  } | null
}

interface UnpaidInvoiceRow {
  id: string
  invoice_number: string
  tenant_id: string
  amount: number
  due_date: string
  branches: { name: string } | null
  profiles: { full_name: string; phone: string | null; is_active: boolean } | null
}

function generateRentInvoiceNumber(dateIso: string): string {
  const datePart = dateIso.replace(/-/g, '')
  const rand = crypto.randomInt(1000, 9999)
  return `INV-RENT-${datePart}-${rand}`
}

async function authorizeCronOrAdmin(request: NextRequest): Promise<boolean> {
  // 1. Cek Authorization: Bearer <CRON_SECRET>
  const cronSecret = process.env.CRON_SECRET
  const authHeader = request.headers.get('authorization') ?? ''
  if (cronSecret && authHeader === `Bearer ${cronSecret}`) {
    return true
  }

  // 2. Atau cek sesi login role ADMIN (untuk tombol simulasi Cron di /admin/billing)
  try {
    const supabase = await createClient()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) return false

    const { data: profile } = await supabase
      .from('profiles')
      .select('role, is_active')
      .eq('id', user.id)
      .single<{ role: UserRole; is_active: boolean }>()

    return Boolean(profile && profile.is_active && profile.role === 'ADMIN')
  } catch {
    return false
  }
}

async function runBillingAndReminders(request: NextRequest) {
  const isAuthorized = await authorizeCronOrAdmin(request)
  if (!isAuthorized) {
    return NextResponse.json(
      { error: 'Unauthorized — Memerlukan CRON_SECRET atau sesi Admin.' },
      { status: 401 }
    )
  }

  try {
    const admin = createAdminClient()
    const todayWib = getTodayWibIso()
    const startOfTodayWibIso = `${todayWib}T00:00:00+07:00`

    const generatedInvoices: string[] = []
    const sentReminders: string[] = []
    let skippedDuplicateReminders = 0

    // =========================================================================
    // 1. AUTO-GENERATE INVOICE SEWA (next_due_date <= 7 hari dari hari ini)
    // =========================================================================
    const { data: activeLeases, error: leasesError } = await admin
      .from('leases')
      .select(
        `
        id,
        tenant_id,
        room_id,
        branch_id,
        billing_cycle_months,
        next_due_date,
        profiles (is_active),
        rooms (room_number, price_1m, price_3m, price_6m, price_12m)
      `
      )
      .eq('status', 'ACTIVE')
      .returns<ActiveLeaseRow[]>()

    if (leasesError) {
      throw new Error(`Gagal mengambil data kontrak aktif: ${leasesError.message}`)
    }

    for (const lease of activeLeases ?? []) {
      // Pastikan hanya menagih penghuni yang masih aktif (belum checkout)
      if (!lease.profiles?.is_active) continue
      const daysUntilDue = diffDaysIso(todayWib, lease.next_due_date)
      if (daysUntilDue > 7 || !lease.rooms) continue

      // Cek apakah sudah ada invoice RENT (UNPAID atau PAID) untuk due_date tersebut
      const { data: existingInv } = await admin
        .from('invoices')
        .select('id')
        .eq('lease_id', lease.id)
        .eq('type', 'RENT')
        .eq('due_date', lease.next_due_date)
        .in('status', ['UNPAID', 'PAID'])
        .limit(1)
        .maybeSingle()

      if (existingInv) continue

      const amount = getRoomPriceByCycle(
        lease.rooms,
        lease.billing_cycle_months
      )
      if (amount <= 0) continue

      const invoiceNumber = generateRentInvoiceNumber(todayWib)
      const { error: insertInvError } = await admin.from('invoices').insert({
        invoice_number: invoiceNumber,
        lease_id: lease.id,
        tenant_id: lease.tenant_id,
        branch_id: lease.branch_id,
        type: 'RENT',
        amount,
        due_date: lease.next_due_date,
        status: 'UNPAID',
      })

      if (!insertInvError) {
        generatedInvoices.push(
          `${invoiceNumber} (Kamar ${lease.rooms.room_number}, jatuh tempo ${lease.next_due_date})`
        )
      }
    }

    // =========================================================================
    // 2. PENGINGAT OTOMATIS H-3, H-2, H-1 UNTUK INVOICE UNPAID
    // =========================================================================
    const { data: unpaidInvoices, error: unpaidError } = await admin
      .from('invoices')
      .select(
        `
        id,
        invoice_number,
        tenant_id,
        amount,
        due_date,
        branches (name),
        profiles (full_name, phone, is_active)
      `
      )
      .eq('status', 'UNPAID')
      .eq('type', 'RENT')
      .returns<UnpaidInvoiceRow[]>()

    if (unpaidError) {
      throw new Error(`Gagal mengambil tagihan UNPAID: ${unpaidError.message}`)
    }

    for (const inv of unpaidInvoices ?? []) {
      if (!inv.profiles?.is_active) continue
      const daysRemaining = diffDaysIso(todayWib, inv.due_date)
      if (![3, 2, 1].includes(daysRemaining)) continue

      const title = `Pengingat Tagihan Sewa (H-${daysRemaining})`

      // Cegah duplikasi notifikasi pada hari yang sama untuk invoice yang sama
      const { data: existingNotif } = await admin
        .from('notifications')
        .select('id')
        .eq('user_id', inv.tenant_id)
        .gte('created_at', startOfTodayWibIso)
        .ilike('message', `%${inv.invoice_number}%`)
        .limit(1)
        .maybeSingle()

      if (existingNotif) {
        skippedDuplicateReminders += 1
        continue
      }

      const tenantName = inv.profiles?.full_name || 'Penghuni'
      const branchName = inv.branches?.name || 'Kost SCI Putri'
      const message = `Halo Kak ${tenantName}, pengingat ramah bahwa tagihan sewa ${branchName} (${inv.invoice_number}) sebesar ${formatRupiah(inv.amount)} akan jatuh tempo dalam ${daysRemaining} hari lagi (${formatDateId(inv.due_date)}). Silakan selesaikan pembayaran melalui menu Tagihan.`

      const res = await sendNotification({
        userId: inv.tenant_id,
        phone: inv.profiles?.phone,
        title,
        message,
      })

      if (res.inAppSaved) {
        sentReminders.push(
          `${inv.invoice_number} — H-${daysRemaining} (${tenantName})`
        )
      }
    }

    return NextResponse.json({
      success: true,
      dateWib: todayWib,
      generatedInvoicesCount: generatedInvoices.length,
      remindersSentCount: sentReminders.length,
      skippedDuplicateReminders,
      generatedInvoices,
      sentReminders,
    })
  } catch (err) {
    console.error('[Cron /api/cron/billing-reminders]', err)
    return NextResponse.json(
      {
        success: false,
        error:
          err instanceof Error
            ? err.message
            : 'Gagal menjalankan proses cek tagihan & pengingat.',
      },
      { status: 500 }
    )
  }
}

// Mendukung POST (sesuai permintaan & tombol simulasi Admin) serta GET (default Vercel Cron)
export async function POST(request: NextRequest) {
  return runBillingAndReminders(request)
}

export async function GET(request: NextRequest) {
  return runBillingAndReminders(request)
}
