import { NextResponse, type NextRequest } from 'next/server'
import { generateLeaseContractPdf } from '@/lib/pdf/lease-contract'
import { createClient } from '@/lib/supabase/server'
import { getRoomPriceByCycle, type LeaseWithDetails } from '@/lib/types'

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ leaseId: string }> }
) {
  const { leaseId } = await context.params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return NextResponse.json(
      { error: 'Autentikasi diperlukan untuk mengunduh kontrak.' },
      { status: 401 }
    )
  }

  // RLS pada tabel leases otomatis membatasi akses:
  // - TENANT: hanya miliknya sendiri
  // - MANAGER: hanya cabang miliknya
  // - ADMIN: seluruh cabang
  const { data: lease, error } = await supabase
    .from('leases')
    .select(
      `
      *,
      branches (id, name, address, is_deposit_enabled),
      rooms (id, room_number, floor, price_1m, price_3m, price_6m, price_12m, status),
      profiles (id, full_name, email, phone, ktp_url, is_active)
    `
    )
    .eq('id', leaseId)
    .single<LeaseWithDetails>()

  if (error || !lease || !lease.rooms || !lease.branches || !lease.profiles) {
    return NextResponse.json(
      { error: 'Kontrak sewa tidak ditemukan atau Anda tidak memiliki akses.' },
      { status: 404 }
    )
  }

  const rentAmount = getRoomPriceByCycle(
    lease.rooms,
    lease.billing_cycle_months
  )

  const pdfBytes = await generateLeaseContractPdf({
    leaseId: lease.id,
    branchName: lease.branches.name,
    branchAddress: lease.branches.address ?? '',
    roomNumber: lease.rooms.room_number,
    floor: lease.rooms.floor,
    tenantName: lease.profiles.full_name || lease.profiles.email,
    tenantEmail: lease.profiles.email,
    tenantPhone: lease.profiles.phone ?? '-',
    billingCycleMonths: lease.billing_cycle_months,
    rentAmount,
    depositAmount: lease.deposit_amount,
    startDate: lease.start_date,
    nextDueDate: lease.next_due_date,
  })

  const safeBranch = lease.branches.name.replace(/[^a-zA-Z0-9]+/g, '-')
  const safeRoom = lease.rooms.room_number.replace(/[^a-zA-Z0-9]+/g, '-')
  const filename = `Kontrak-${safeBranch}-Kamar-${safeRoom}.pdf`
  const isInline = request.nextUrl.searchParams.get('inline') === '1'

  return new NextResponse(Buffer.from(pdfBytes), {
    status: 200,
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `${isInline ? 'inline' : 'attachment'}; filename="${filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
